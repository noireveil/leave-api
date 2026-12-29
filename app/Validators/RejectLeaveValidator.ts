import { schema, rules, CustomMessages } from '@ioc:Adonis/Core/Validator'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

export default class RejectLeaveValidator {
  constructor(protected ctx: HttpContextContract) {}

  public schema = schema.create({
    rejection_reason: schema.string.optional({ trim: true }, [
      rules.maxLength(500),
    ]),
  })

  public messages: CustomMessages = {
    'rejection_reason.maxLength': 'Alasan penolakan maksimal 500 karakter',
  }
}