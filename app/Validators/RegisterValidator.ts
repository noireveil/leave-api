import { schema, rules, CustomMessages } from '@ioc:Adonis/Core/Validator'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

export default class RegisterValidator {
  constructor(protected ctx: HttpContextContract) {}

  public schema = schema.create({
    name: schema.string({ trim: true }, [
      rules.minLength(2),
      rules.maxLength(100),
    ]),
    email: schema.string({ trim: true }, [
      rules.email(),
      rules.unique({ table: 'users', column: 'email' }),
    ]),
    password: schema.string({}, [rules.minLength(6)]),
  })

  public messages: CustomMessages = {
    'name.required': 'Nama wajib diisi',
    'email.required': 'Email wajib diisi',
    'email.email': 'Format email tidak valid',
    'email.unique': 'Email sudah terdaftar',
    'password.required': 'Password wajib diisi',
    'password.minLength': 'Password minimal 6 karakter',
  }
}