import { DateTime } from 'luxon'
import { BaseModel, BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm'
import User from 'App/Models/User'

export default class LeaveRequest extends BaseModel {
  @column({ isPrimary: true })
  public id: number

  @column()
  public userId: number

  @column.date()
  public startDate: DateTime

  @column.date()
  public endDate: DateTime

  @column()
  public totalDays: number

  @column()
  public reason: string

  @column()
  public attachmentPath: string

  @column()
  public status: 'pending' | 'approved' | 'rejected'

  @column()
  public reviewedBy: number | null

  @column.dateTime()
  public reviewedAt: DateTime | null

  @column()
  public rejectionReason: string | null

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime

  @belongsTo(() => User)
  public user: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'reviewedBy' })
  public reviewer: BelongsTo<typeof User>
}