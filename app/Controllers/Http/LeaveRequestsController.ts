import { DateTime } from 'luxon'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import LeaveRequestService from 'App/Services/LeaveRequestService'
import CreateLeaveValidator from 'App/Validators/CreateLeaveValidator'
import RejectLeaveValidator from 'App/Validators/RejectLeaveValidator'

export default class LeaveRequestsController {
  private leaveService = new LeaveRequestService()

  private handleError(error: any, response: HttpContextContract['response']) {
    if (error.code === 'E_ROW_NOT_FOUND') {
      return response.notFound({ message: 'Pengajuan cuti tidak ditemukan' })
    }
    if (error.status) {
      return response.status(error.status).send({ message: error.message })
    }
    throw error
  }

  public async store({ request, auth, response }: HttpContextContract) {
    const payload = await request.validate(CreateLeaveValidator)

    try {
      const leave = await this.leaveService.create(
        auth.user!.id,
        {
          start_date: payload.start_date,
          end_date: payload.end_date,
          reason: payload.reason,
        },
        payload.attachment
      )

      return response.created({
        message: 'Pengajuan cuti berhasil dibuat',
        data: leave,
      })
    } catch (error) {
      return this.handleError(error, response)
    }
  }

  public async myRequests({ auth, response }: HttpContextContract) {
    const user = auth.user!
    const year = DateTime.now().year
    const [quota, requests] = await Promise.all([
      this.leaveService.getQuotaSummary(user.id, year),
      this.leaveService.getMyRequests(user.id),
    ])

    return response.ok({
      message: 'Berhasil mengambil data cuti Anda',
      data: { quota, requests },
    })
  }

  public async downloadAttachment({ params, auth, response }: HttpContextContract) {
    try {
      const filePath = await this.leaveService.getAttachmentPath(
        Number(params.id),
        auth.user!
      )
      return response.download(filePath)
    } catch (error) {
      return this.handleError(error, response)
    }
  }

  public async index({ request, response }: HttpContextContract) {
    const status = request.qs().status as string | undefined
    const requests = await this.leaveService.getAllRequests(status)

    return response.ok({
      message: 'Berhasil mengambil semua pengajuan cuti',
      data: requests,
    })
  }

  public async approve({ params, auth, response }: HttpContextContract) {
    try {
      const leave = await this.leaveService.review(
        Number(params.id),
        auth.user!.id,
        'approved'
      )

      return response.ok({
        message: 'Pengajuan cuti disetujui',
        data: leave,
      })
    } catch (error) {
      return this.handleError(error, response)
    }
  }

  public async reject({ params, request, auth, response }: HttpContextContract) {
    const payload = await request.validate(RejectLeaveValidator)

    try {
      const leave = await this.leaveService.review(
        Number(params.id),
        auth.user!.id,
        'rejected',
        payload.rejection_reason
      )

      return response.ok({
        message: 'Pengajuan cuti ditolak',
        data: leave,
      })
    } catch (error) {
      return this.handleError(error, response)
    }
  }
}