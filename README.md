# Leave Management API

RESTful API untuk sistem manajemen cuti karyawan berbasis **AdonisJS v5**, **TypeScript**, dan **PostgreSQL**. Mendukung autentikasi konvensional (email/password) maupun OAuth GitHub (`@ioc:Adonis/Addons/Ally`), pemisahan hak akses berbasis role (`employee` dan `admin`), validasi kuota cuti tahunan, unggah bukti pendukung, dan alur persetujuan cuti.

## Dokumentasi API & Postman

Mulai Postman v12.40.4, fitur publish dokumentasi publik untuk collection baru telah dinonaktifkan oleh Postman. Oleh karena itu, koleksi Postman dan spesifikasi OpenAPI disertakan langsung di dalam repositori ini:

* **Koleksi Postman:** [`docs/leave-management-api.postman_collection.json`](docs/leave-management-api.postman_collection.json)
* **Spesifikasi OpenAPI 3.0:** [`docs/openapi.yaml`](docs/openapi.yaml)
* **Diagram Arsitektur (Excalidraw):** [`https://excalidraw.com/#json=L3IT9p_0DOMHLhO5VZhF9,ZOYxAg7-ph1rVPzap_u5Hg`](https://excalidraw.com/#json=L3IT9p_0DOMHLhO5VZhF9,ZOYxAg7-ph1rVPzap_u5Hg)

### Cara Menggunakan di Postman

1. Buka Postman lalu pilih **Import**, kemudian unggah file `docs/leave-management-api.postman_collection.json`.
2. Buat Environment baru dengan variabel berikut:
   * `base_url`: `http://localhost:3333`
   * `employee_token`: *(isi dengan `data.token.token` dari endpoint Login Employee)*
   * `admin_token`: *(isi dengan `data.token.token` dari endpoint Login Admin)*
3. Untuk endpoint GitHub OAuth (`GET /api/auth/github/redirect`), buka langsung URL-nya lewat browser.

## Tech Stack

* **Framework:** AdonisJS v5 (API structure)
* **Language:** TypeScript
* **Database & ORM:** PostgreSQL + Lucid ORM (`@adonisjs/lucid`)
* **Authentication:** `@adonisjs/auth` (Opaque Access Tokens / `api` guard)
* **OAuth:** `@ioc:Adonis/Addons/Ally` (GitHub provider, stateless mode)
* **Date Utility:** Luxon (bawaan AdonisJS)

## Arsitektur Sistem

Proyek menggunakan pemisahan tanggung jawab 3 lapis sederhana agar mudah dibaca dan dirawat:

```mermaid
flowchart LR
    Client["Client (Postman / Browser)"] --> Route["Routes (start/routes.ts)"]
    Route --> MW["Middleware (auth, role)"]
    MW --> Ctrl["Controller (HTTP Layer)"]
    Ctrl --> Val["Validator (Input & File)"]
    Ctrl --> Svc["Service (Business Logic)"]
    Svc --> Model["Lucid Model (Database)"]
    Model --> DB[(PostgreSQL)]
```

Peran setiap lapisan:

* **Routes & Middleware (`start/routes.ts`, `app/Middleware/`):** mengarahkan endpoint, memverifikasi Bearer Token lewat middleware `auth`, lalu mengecek hak akses lewat middleware `role`.
* **Validators (`app/Validators/`):** memvalidasi format payload, keunikan email, format tanggal (`YYYY-MM-DD`), serta tipe dan ukuran file `attachment`.
* **Controllers (`app/Controllers/Http/`):** dibuat tipis untuk menerima HTTP request, menjalankan validator, memanggil Service, lalu mengembalikan JSON yang konsisten (`{ message, data }`).
* **Services (`app/Services/`):** menampung seluruh logika bisnis (registrasi/OAuth linking, perhitungan hari cuti, pengecekan kuota 12 hari/tahun, penyimpanan file, hak akses unduh lampiran, dan transisi status cuti).
* **Models (`app/Models/`):** mendefinisikan struktur tabel, relasi `hasMany`/`belongsTo`, dan hook `beforeSave` untuk hashing password.

## Struktur Folder Utama

```text
app/
├── Controllers/Http/
│   ├── AuthController.ts
│   └── LeaveRequestsController.ts
├── Exceptions/
│   └── Handler.ts
├── Middleware/
│   ├── Auth.ts
│   ├── Role.ts
│   └── SilentAuth.ts
├── Models/
│   ├── User.ts
│   └── LeaveRequest.ts
├── Services/
│   ├── AuthService.ts
│   └── LeaveRequestService.ts
└── Validators/
    ├── RegisterValidator.ts
    ├── LoginValidator.ts
    ├── CreateLeaveValidator.ts
    └── RejectLeaveValidator.ts
database/
├── migrations/
└── seeders/
    └── UserSeeder.ts
docs/
├── leave-management-api.postman_collection.json
├── leave-management-architecture.excalidraw
└── openapi.yaml
```

## Desain Database

Terdapat tiga tabel utama:

* **`users`**: `id`, `name`, `email` (unique), `password` (nullable untuk akun OAuth), `role` (`employee` | `admin`, default `employee`), `oauth_provider` (nullable), `oauth_id` (nullable), timestamps.
* **`api_tokens`**: tabel bawaan `@adonisjs/auth` untuk menyimpan token akses aktif (opaque token).
* **`leave_requests`**: `id`, `user_id` (FK ke `users`), `start_date`, `end_date`, `total_days`, `reason`, `attachment_path`, `status` (`pending` | `approved` | `rejected`, default `pending`), `reviewed_by` (nullable FK ke `users`), `reviewed_at` (nullable), `rejection_reason` (nullable), timestamps.

### Alur Autentikasi OAuth GitHub (Stateless)

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API as Leave API
    participant GitHub

    User->>Browser: Buka /api/auth/github/redirect
    Browser->>API: GET /api/auth/github/redirect
    API-->>Browser: Redirect ke GitHub OAuth (stateless)
    Browser->>GitHub: User menyetujui akses (scope user:email)
    GitHub-->>Browser: Callback membawa code
    Browser->>API: GET /api/auth/github/callback?code=...
    API->>GitHub: Tukar code & ambil profil/email
    API->>API: Cari atau buat user (role employee)
    API-->>Browser: 200 OK JSON { user, token }
```

Mode `.stateless()` dipakai karena REST API ini berbasis Bearer Token tanpa session cookie.

### Alur Status & Logika Bisnis Cuti

```mermaid
stateDiagram-v2
    [*] --> pending : Employee submit pengajuan
    pending --> approved : Admin approve
    pending --> rejected : Admin reject (opsional rejection_reason)
```

Aturan bisnis yang diterapkan di `LeaveRequestService`:

* **Kuota 12 hari per tahun:** sisa kuota tidak disimpan sebagai kolom statis di tabel `users`, melainkan dihitung dinamis dengan `SUM(total_days)` pada tahun yang sama. Tujuannya menjaga satu sumber kebenaran agar kuota otomatis kembali ketika pengajuan ditolak.
* **Pencegahan spam kuota:** perhitungan kuota terpakai mencakup status `approved` dan `pending` sehingga karyawan tidak bisa mengirim pengajuan melebihi sisa kuota sebelum pengajuan sebelumnya direview Admin.
* **Validasi tanggal:** `end_date` tidak boleh sebelum `start_date`, dan rentang tanggal harus berada di tahun kalender yang sama. Jumlah hari dihitung inklusif (`end - start + 1`).
* **Bukti pendukung (`attachment`):** wajib diunggah via `multipart/form-data`, format `pdf`, `jpg`, `jpeg`, atau `png`, ukuran maksimal `2MB`, disimpan di `tmp/uploads/`. File hanya bisa diunduh oleh pemilik pengajuan atau Admin.
* **Transisi status satu arah:** hanya pengajuan berstatus `pending` yang dapat diubah menjadi `approved` atau `rejected`. Review ulang akan ditolak dengan status `400 Bad Request`.
* **Keamanan role:** endpoint register dan login OAuth selalu mengunci `role` ke `'employee'`. Akun `admin` hanya dibuat melalui seeder.

## Daftar Endpoint API

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi akun baru (`role` dipaksa `employee`) |
| `POST` | `/api/auth/login` | Publik | Login email dan password, mengembalikan Bearer Token |
| `GET` | `/api/auth/github/redirect` | Publik | Memulai login GitHub OAuth (dibuka lewat browser) |
| `GET` | `/api/auth/github/callback` | Publik | Callback OAuth GitHub, mengembalikan JSON `user` & `token` |
| `GET` | `/api/auth/me` | Auth | Profil user login beserta ringkasan kuota tahun berjalan |
| `POST` | `/api/auth/logout` | Auth | Mencabut token akses aktif |
| `POST` | `/api/leave-requests` | Employee | Ajukan cuti (`form-data`: `start_date`, `end_date`, `reason`, `attachment`) |
| `GET` | `/api/leave-requests/me` | Employee | Riwayat pengajuan sendiri beserta sisa kuota |
| `GET` | `/api/leave-requests/:id/attachment` | Pemilik / Admin | Mengunduh file bukti pendukung |
| `GET` | `/api/admin/leave-requests` | Admin | Melihat semua pengajuan (mendukung filter `?status=pending\|approved\|rejected`) |
| `PATCH` | `/api/admin/leave-requests/:id/approve` | Admin | Menyetujui pengajuan cuti (`pending` -> `approved`) |
| `PATCH` | `/api/admin/leave-requests/:id/reject` | Admin | Menolak pengajuan cuti (`pending` -> `rejected`) |

## Panduan Instalasi & Setup Lokal

### 1. Prasyarat

* Node.js (direkomendasikan v20 LTS; diuji juga di v24)
* PostgreSQL
* Akun GitHub untuk membuat OAuth App

### 2. Clone & Install Dependencies

```bash
git clone https://github.com/noireveil/leave-api.git
cd leave-api
npm install
```

### 3. Setup Database PostgreSQL

```bash
sudo service postgresql start
sudo -u postgres psql
```

```sql
CREATE USER leave_user WITH PASSWORD 'password123';
CREATE DATABASE leave_db OWNER leave_user;
\q
```

### 4. Konfigurasi GitHub OAuth App

1. Buka GitHub -> **Settings > Developer settings > OAuth Apps > New OAuth App**.
2. Isi:
   * **Homepage URL:** `http://localhost:3333`
   * **Authorization callback URL:** `http://localhost:3333/api/auth/github/callback`
3. Salin **Client ID** dan buat **Client Secret**.

### 5. Setup Environment (`.env`)

```bash
cp .env.example .env
node ace generate:key
```

Salin hasil key ke `APP_KEY`, lalu sesuaikan kredensial PostgreSQL (`PG_*`) serta `GITHUB_CLIENT_ID` dan `GITHUB_CLIENT_SECRET` di file `.env`.

### 6. Migrasi, Seeder, dan Jalankan Server

```bash
node ace migration:run
node ace db:seed
node ace serve --watch
```

Server berjalan di `http://localhost:3333`.

## Akun Demo (Hasil Seeder)

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@company.test` | `admin123` |
| Employee | `employee@company.test` | `admin123` |

## Cara Menguji GitHub OAuth

1. Buka `http://localhost:3333/api/auth/github/redirect` di browser.
2. Setujui otorisasi akun GitHub.
3. Browser akan menampilkan JSON berisi `data.user` dan `data.token.token`.
4. Salin nilai `data.token.token` lalu tempel sebagai Bearer Token di Postman untuk mengakses endpoint terproteksi.

## Keterbatasan & Pengembangan Lanjutan

* Perhitungan `total_days` masih memakai hari kalender inklusif, belum mengecualikan akhir pekan atau hari libur nasional.
* Pengajuan cuti belum mendukung rentang lintas tahun kalender (contoh: 30 Desember ke 2 Januari).
* Belum ada validasi bentrok (overlap) tanggal antar pengajuan dari user yang sama.
* Penyimpanan lampiran masih di disk lokal (`tmp/uploads/`); untuk produksi disarankan memakai object storage (seperti S3/Cloudflare R2).