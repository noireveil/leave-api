import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import AuthService from 'App/Services/AuthService'
import RegisterValidator from 'App/Validators/RegisterValidator'
import LoginValidator from 'App/Validators/LoginValidator'
import { DateTime } from 'luxon'
import LeaveRequestService from 'App/Services/LeaveRequestService'

export default class AuthController {
  private authService = new AuthService()
  private leaveService = new LeaveRequestService()

  public async register({ request, auth, response }: HttpContextContract) {
    const payload = await request.validate(RegisterValidator)
    const user = await this.authService.register(payload)
    const token = await auth.use('api').generate(user)

    return response.created({
      message: 'Registrasi berhasil',
      data: { user, token },
    })
  }

  public async login({ request, auth, response }: HttpContextContract) {
    const payload = await request.validate(LoginValidator)
    const user = await this.authService.validateCredentials(
      payload.email,
      payload.password
    )

    if (!user) {
      return response.unauthorized({
        message: 'Email atau password salah',
      })
    }

    const token = await auth.use('api').generate(user)

    return response.ok({
      message: 'Login berhasil',
      data: { user, token },
    })
  }

  public async me({ auth, response }: HttpContextContract) {
    const user = auth.user!
    const quota = await this.leaveService.getQuotaSummary(user.id, DateTime.now().year)

    return response.ok({
      message: 'Berhasil mengambil profil',
      data: { user, leave_quota: quota },
    })
  }

  public async logout({ auth, response }: HttpContextContract) {
    await auth.use('api').revoke()

    return response.ok({
      message: 'Logout berhasil',
    })
  }

  public async githubRedirect({ ally }: HttpContextContract) {
    return ally.use('github').stateless().redirect()
  }

  public async githubCallback({ ally, auth, response }: HttpContextContract) {
    const github = ally.use('github').stateless()

    if (github.accessDenied()) {
      return response.unauthorized({
        message: 'Akses login GitHub dibatalkan',
      })
    }

    if (github.hasError()) {
      return response.badRequest({
        message: github.getError() || 'Gagal login dengan GitHub',
      })
    }

    const githubUser = await github.user()

    if (!githubUser.email) {
      return response.badRequest({
        message: 'Email GitHub tidak ditemukan. Pastikan akun memiliki email terverifikasi.',
      })
    }

    const user = await this.authService.findOrCreateOAuthUser({
      provider: 'github',
      providerId: String(githubUser.id),
      name: githubUser.name || githubUser.nickName,
      email: githubUser.email,
    })

    const token = await auth.use('api').generate(user)

    return response.ok({
      message: 'Login GitHub berhasil',
      data: { user, token },
    })
  }
}