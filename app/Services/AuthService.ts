import Hash from '@ioc:Adonis/Core/Hash'
import User from 'App/Models/User'

type RegisterInput = {
  name: string
  email: string
  password: string
}

type OAuthInput = {
  provider: string
  providerId: string
  name: string
  email: string
}

export default class AuthService {
  public async register(data: RegisterInput) {
    return User.create({
      name: data.name,
      email: data.email,
      password: data.password,
      role: 'employee',
    })
  }

  public async validateCredentials(email: string, password: string) {
    const user = await User.findBy('email', email)
    // User OAuth tidak punya password lokal, langsung tolak jika mencoba login manual
    if (!user || !user.password) {
      return null
    }

    const isValid = await Hash.verify(user.password, password)
    if (!isValid) {
      return null
    }

    return user
  }

  public async findOrCreateOAuthUser(data: OAuthInput) {
    let user = await User.findBy('email', data.email)

    if (!user) {
      user = await User.create({
        name: data.name,
        email: data.email,
        password: null,
        role: 'employee',
        oauthProvider: data.provider,
        oauthId: data.providerId,
      })
    } else if (!user.oauthProvider || !user.oauthId) {
      // Kalau email sudah terdaftar manual sebelumnya, hubungkan saja ke akun OAuth
      user.oauthProvider = data.provider
      user.oauthId = data.providerId
      await user.save()
    }

    return user
  }
}