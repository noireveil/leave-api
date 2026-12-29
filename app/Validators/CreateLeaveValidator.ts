import { schema, rules, CustomMessages } from '@ioc:Adonis/Core/Validator'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

export default class CreateLeaveValidator {
  constructor(protected ctx: HttpContextContract) {}

  public schema = schema.create({
    start_date: schema.date({ format: 'yyyy-MM-dd' }),
    end_date: schema.date({ format: 'yyyy-MM-dd' }),
    reason: schema.string({ trim: true }, [
      rules.minLength(5),
      rules.maxLength(500),
    ]),
    attachment: schema.file({
      size: '2mb',
      extnames: ['pdf', 'jpg', 'jpeg', 'png'],
    }),
  })

  public messages: CustomMessages = {
    'start_date.required': 'start_date wajib diisi',
    'start_date.date.format': 'Format start_date harus YYYY-MM-DD',
    'end_date.required': 'end_date wajib diisi',
    'end_date.date.format': 'Format end_date harus YYYY-MM-DD',
    'reason.required': 'Alasan cuti wajib diisi',
    'reason.minLength': 'Alasan cuti minimal 5 karakter',
    'attachment.required': 'Bukti pendukung (attachment) wajib diunggah',
    'attachment.file.size': 'Ukuran file maksimal 2MB',
    'attachment.file.extname': 'Format file harus pdf, jpg, jpeg, atau png',
  }
}