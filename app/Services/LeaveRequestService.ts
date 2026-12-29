import fs from 'fs'
import { DateTime } from 'luxon'
import Application from '@ioc:Adonis/Core/Application'
import type { MultipartFileContract } from '@ioc:Adonis/Core/BodyParser'
import LeaveRequest from 'App/Models/LeaveRequest'
import User from 'App/Models/User'

const MAX_LEAVE_PER_YEAR = 12

type CreateLeaveInput = {
  start_date: DateTime
  end_date: DateTime
  reason: string
}

export default class LeaveRequestService {
  public async getUsedDays(userId: number, year: number): Promise<number> {
    const startOfYear = `${year}-01-01`
    const endOfYear = `${year}-12-31`

    const result = await LeaveRequest.query()
      .where('user_id', userId)
      .whereIn('status', ['approved', 'pending'])
      .whereBetween('start_date', [startOfYear, endOfYear])
      .sum('total_days as total')
      .first()

    return Number(result?.$extras.total || 0)
  }

  public async getQuotaSummary(userId: number, year: number) {
    const usedDays = await this.getUsedDays(userId, year)
    return {
      year,
      limit: MAX_LEAVE_PER_YEAR,
      used_days: usedDays,
      remaining_days: MAX_LEAVE_PER_YEAR - usedDays,
    }
  }

  public async create(
    userId: number,
    payload: CreateLeaveInput,
    attachment: MultipartFileContract
  ) {
    const start = payload.start_date.startOf('day')
    const end = payload.end_date.startOf('day')

    if (end < start) {
      throw { status: 400, message: 'end_date tidak boleh sebelum start_date' }
    }

    if (start.year !== end.year) {
      throw { status: 400, message: 'Pengajuan cuti harus dalam tahun yang sama' }
    }

    const totalDays = Math.floor(end.diff(start, 'days').days) + 1
    const usedDays = await this.getUsedDays(userId, start.year)

    if (usedDays + totalDays > MAX_LEAVE_PER_YEAR) {
      const remaining = MAX_LEAVE_PER_YEAR - usedDays
      throw {
        status: 400,
        message: `Kuota tidak cukup. Sisa kuota tahun ${start.year}: ${remaining} hari`,
      }
    }

    const fileName = `${Date.now()}-${userId}.${attachment.extname}`
    await attachment.move(Application.tmpPath('uploads'), {
      name: fileName,
      overwrite: true,
    })

    if (attachment.state !== 'moved') {
      throw { status: 500, message: 'Gagal menyimpan file bukti pendukung' }
    }

    return LeaveRequest.create({
      userId,
      startDate: start,
      endDate: end,
      totalDays,
      reason: payload.reason,
      attachmentPath: `uploads/${fileName}`,
      status: 'pending',
    })
  }

  public async getMyRequests(userId: number) {
    return LeaveRequest.query()
      .where('user_id', userId)
      .preload('reviewer', (query) => {
        query.select('id', 'name', 'email')
      })
      .orderBy('created_at', 'desc')
  }

  public async getAllRequests(status?: string) {
    const query = LeaveRequest.query()
      .preload('user', (q) => q.select('id', 'name', 'email', 'role'))
      .preload('reviewer', (q) => q.select('id', 'name', 'email'))
      .orderBy('created_at', 'desc')

    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query.where('status', status)
    }

    return query
  }

  public async getAttachmentPath(leaveId: number, user: User): Promise<string> {
    const leave = await LeaveRequest.findOrFail(leaveId)

    if (leave.userId !== user.id && user.role !== 'admin') {
      throw { status: 403, message: 'Anda tidak memiliki akses ke file ini' }
    }

    const filePath = Application.tmpPath(leave.attachmentPath)
    if (!fs.existsSync(filePath)) {
      throw { status: 404, message: 'File bukti pendukung tidak ditemukan' }
    }

    return filePath
  }

  public async review(
    leaveId: number,
    adminId: number,
    action: 'approved' | 'rejected',
    rejectionReason?: string
  ) {
    const leave = await LeaveRequest.findOrFail(leaveId)

    if (leave.status !== 'pending') {
      throw { status: 400, message: 'Pengajuan cuti sudah diproses sebelumnya' }
    }

    leave.status = action
    leave.reviewedBy = adminId
    leave.reviewedAt = DateTime.now()
    leave.rejectionReason = action === 'rejected' ? rejectionReason || null : null
    await leave.save()

    return leave
  }
}