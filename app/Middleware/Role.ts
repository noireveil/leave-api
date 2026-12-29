import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

export default class Role {
  public async handle(
    { auth, response }: HttpContextContract,
    next: () => Promise<void>,
    allowedRoles: string[]
  ) {
    const user = auth.user

    if (!user || !allowedRoles.includes(user.role)) {
      return response.forbidden({
        message: 'Akses ditolak. Role Anda tidak memiliki izin.',
      })
    }

    await next()
  }
}