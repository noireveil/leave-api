import BaseSeeder from '@ioc:Adonis/Lucid/Seeder'
import User from 'App/Models/User'

export default class extends BaseSeeder {
  public async run () {
    // Write your database queries inside the run method
    await User.updateOrCreateMany('email', [
      {
        name: 'Admin HR',
        email: 'admin@company.test',
        password: 'admin123',
        role: 'admin',
      },
      {
        name: 'Budi Employee',
        email: 'employee@company.test',
        password: 'admin123',
        role: 'employee',
      },
    ])
  }
}
