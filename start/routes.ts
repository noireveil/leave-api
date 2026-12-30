/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| This file is dedicated for defining HTTP routes. A single file is enough
| for majority of projects, however you can define routes in different
| files and just make sure to import them inside this file. For example
|
| Define routes in following two files
| ├── start/routes/cart.ts
| ├── start/routes/customer.ts
|
| and then import them inside `start/routes.ts` as follows
|
| import './routes/cart'
| import './routes/customer'
|
*/

import fs from 'fs'
import Application from '@ioc:Adonis/Core/Application'
import Route from '@ioc:Adonis/Core/Route'

Route.get('/', async () => {
  return { message: 'Leave Management API aktif' }
})

Route.get('/openapi.yaml', async ({ response }) => {
  const filePath = Application.appRoot + '/docs/openapi.yaml'
  response.header('Content-Type', 'application/yaml; charset=utf-8')
  return fs.readFileSync(filePath, 'utf-8')
})

Route.get('/docs', async ({ response }) => {
  const html = `<!doctype html>
<html>
  <head>
    <title>Leave Management API Docs</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script
      id="api-reference"
      data-url="/openapi.yaml"
    ></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`

  response.header('Content-Type', 'text/html; charset=utf-8')
  return html
})

Route.group(() => {
  Route.group(() => {
    Route.post('/register', 'AuthController.register')
    Route.post('/login', 'AuthController.login')

    Route.get('/github/redirect', 'AuthController.githubRedirect')
    Route.get('/github/callback', 'AuthController.githubCallback')

    Route.group(() => {
      Route.get('/me', 'AuthController.me')
      Route.post('/logout', 'AuthController.logout')
    }).middleware('auth')
  }).prefix('/auth')

  Route.group(() => {
    Route.post('/', 'LeaveRequestsController.store').middleware('role:employee')
    Route.get('/me', 'LeaveRequestsController.myRequests').middleware('role:employee')
    Route.get('/:id/attachment', 'LeaveRequestsController.downloadAttachment')
  })
    .prefix('/leave-requests')
    .middleware('auth')

  Route.group(() => {
    Route.get('/', 'LeaveRequestsController.index')
    Route.patch('/:id/approve', 'LeaveRequestsController.approve')
    Route.patch('/:id/reject', 'LeaveRequestsController.reject')
  })
    .prefix('/admin/leave-requests')
    .middleware(['auth', 'role:admin'])
}).prefix('/api')
