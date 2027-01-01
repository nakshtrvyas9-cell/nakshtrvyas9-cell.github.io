import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { prisma } from '../src/config/prisma.js'
import {
  setupTestDatabase, resetDatabase, seedFixtures, getFixtures,
  http, loginAs, nextBusinessDate, guestBookingPayload
} from './helpers.js'

const ORIGIN = 'http://localhost:5173'

function sundayDate() {
  const d = new Date()
  const daysUntilSunday = (7 - d.getUTCDay()) % 7 || 7
  d.setUTCDate(d.getUTCDate() + daysUntilSunday)
  return d.toISOString().slice(0, 10)
}

describe('Appointment Booking Engine', () => {
  let admin, client, staff

  beforeAll(setupTestDatabase)
  beforeEach(async () => {
    await resetDatabase()
    await seedFixtures()
    admin = await loginAs('admin@admin.com', 'admin')
    client = await loginAs('client@example.com', 'client123')
    staff = await loginAs('john@elegancesalon.com', 'staff123')
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('returns available staff for a valid slot', async () => {
    const res = await http('get', `/api/v1/appointments/availability?date=${nextBusinessDate()}&time=12:00&serviceName=Haircut`)
    expect(res.status).toBe(200)
    expect(res.body.data.staff.length).toBe(2)
  })

  it('rejects Sunday bookings and out-of-hours slots', async () => {
    const sunday = await http('post', '/api/v1/appointments')
      .send(guestBookingPayload({ date: sundayDate(), time: '12:00' }))
    expect(sunday.status).toBe(400)
    expect(sunday.body.error.message).toMatch(/Sunday/i)

    const tooLate = await http('post', '/api/v1/appointments')
      .send(guestBookingPayload({ time: '21:00' }))
    expect(tooLate.status).toBe(400)
  })

  it('creates a booking with transactional items, correct pricing and legacy UI status', async () => {
    const res = await http('post', '/api/v1/appointments').send(guestBookingPayload({
      serviceNames: ['Haircut', 'Beard Trim']
    }))
    expect(res.status).toBe(201)
    const appointment = res.body.data
    expect(appointment.status).toBe('Awaiting Confirmation')
    expect(appointment.totalPrice).toBe(45)
    expect(appointment.items.length).toBe(2)
    expect(appointment.items[0].startAt).toBeDefined()
    expect(appointment.items[1].startAt > appointment.items[0].startAt).toBe(true)
    expect(appointment.date).toBe(nextBusinessDate())
    expect(appointment.time).toBe('12:00')
  })

  it('prevents double-booking the same stylist with a preferred stylist', async () => {
    const { staffProfile } = getFixtures()
    const payload = guestBookingPayload({ preferredStaffId: staffProfile.id })

    const first = await http('post', '/api/v1/appointments').send(payload)
    expect(first.status).toBe(201)
    expect(first.body.data.items[0].stylist.id).toBe(staffProfile.id)

    const second = await http('post', '/api/v1/appointments').send({
      ...payload,
      name: 'Second Customer',
      email: 'second@example.com'
    })
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('CONFLICT')
  })

  it('prevents overlapping appointments when concurrent requests target the last available stylist', async () => {
    const { staffProfile, secondStaffProfile } = getFixtures()
    // Occupy the second stylist first, leaving only `staffProfile` free at 12:00.
    const blocker = await http('post', '/api/v1/appointments').send(
      guestBookingPayload({ preferredStaffId: secondStaffProfile.id })
    )
    expect(blocker.status).toBe(201)

    const requests = Array.from({ length: 6 }, (_, i) =>
      http('post', '/api/v1/appointments').send({
        ...guestBookingPayload({
          name: `Concurrent ${i}`,
          email: `concurrent${i}@example.com`,
          phoneNumber: `0336-309079${i}`
        }),
        preferredStaffId: staffProfile.id
      })
    )
    const results = await Promise.all(requests)
    const created = results.filter(r => r.status === 201)
    const conflicts = results.filter(r => r.status === 409)
    expect(created.length).toBe(1)
    expect(conflicts.length).toBe(5)
  })

  it('releases the slot when an appointment is cancelled and allows rebooking', async () => {
    const { staffProfile } = getFixtures()
    const payload = guestBookingPayload({ preferredStaffId: staffProfile.id })
    const created = await http('post', '/api/v1/appointments').send(payload)
    expect(created.status).toBe(201)

    const cancel = await admin.post(`/api/v1/appointments/${created.body.data.id}/cancel`)
      .set('Origin', ORIGIN)
      .send({ reason: 'Customer requested' })
    expect(cancel.status).toBe(200)
    expect(cancel.body.data.status).toBe('Cancelled')

    const rebook = await http('post', '/api/v1/appointments').send({
      ...payload, name: 'Rebooked Client', email: 'rebook@example.com'
    })
    expect(rebook.status).toBe(201)
  })

  it('reschedules an appointment to a free slot and rejects a conflicting slot', async () => {
    const { staffProfile } = getFixtures()
    const first = await http('post', '/api/v1/appointments').send(
      guestBookingPayload({ preferredStaffId: staffProfile.id })
    )
    expect(first.status).toBe(201)
    const id = first.body.data.id

    const reschedule = await admin.post(`/api/v1/appointments/${id}/reschedule`)
      .set('Origin', ORIGIN)
      .send({ date: nextBusinessDate(2), time: '14:00' })
    expect(reschedule.status).toBe(200)
    expect(reschedule.body.data.date).toBe(nextBusinessDate(2))
    expect(reschedule.body.data.time).toBe('14:00')

    await http('post', '/api/v1/appointments').send(
      guestBookingPayload({ preferredStaffId: staffProfile.id, time: '16:00' })
    )
    const conflict = await admin.post(`/api/v1/appointments/${id}/reschedule`)
      .set('Origin', ORIGIN)
      .send({ date: nextBusinessDate(), time: '16:00' })
    expect(conflict.status).toBe(409)
  })

  it('scopes appointment visibility to owner, assigned staff, and admin', async () => {
    const { staffProfile } = getFixtures()
    const created = await client.post('/api/v1/appointments')
      .set('Origin', ORIGIN)
      .send({ ...guestBookingPayload({ preferredStaffId: staffProfile.id }), name: 'Test Client', email: 'client@example.com' })
    expect(created.status).toBe(201)
    const id = created.body.data.id

    const otherClient = await loginAs('john@elegancesalon.com', 'staff123')
    const outsider = await http('post', '/api/v1/auth/register').send({
      name: 'Outsider', email: 'outsider@example.com', phone: '0336-9876543', password: 'Outsider123!'
    })
    const outsiderCookie = outsider.headers['set-cookie']
    const forbidden = await http('get', `/api/v1/appointments/${id}`).set('Cookie', outsiderCookie)
    expect(forbidden.status).toBe(403)

    const own = await client.get('/api/v1/users/me/appointments').set('Origin', ORIGIN)
    expect(own.status).toBe(200)
    expect(own.body.data.some(a => a.id === id)).toBe(true)

    const staffList = await staff.get('/api/v1/appointments').set('Origin', ORIGIN)
    expect(staffList.status).toBe(200)
    expect(staffList.body.data.some(a => a.id === id)).toBe(true)

    const adminList = await admin.get('/api/v1/admin/dashboard/appointments').set('Origin', ORIGIN)
    expect(adminList.status).toBe(200)
    expect(adminList.body.data.some(a => a.id === id)).toBe(true)
    expect(otherClient).toBeDefined()
  })

  it('updates status through PATCH and enforces exclusion constraint at DB level', async () => {
    const { staffProfile, haircut } = getFixtures()
    const created = await http('post', '/api/v1/appointments').send(
      guestBookingPayload({ preferredStaffId: staffProfile.id })
    )
    const id = created.body.data.id
    const item = created.body.data.items[0]

    const patch = await admin.patch(`/api/v1/appointments/${id}`)
      .set('Origin', ORIGIN)
      .send({ status: 'CONFIRMED' })
    expect(patch.status).toBe(200)
    expect(patch.body.data.status).toBe('Confirmed')

    // Attempt a direct raw insert violating the PostgreSQL exclusion constraint
    const start = item.startAt
    const end = new Date(new Date(start).getTime() + 30 * 60000).toISOString()
    await expect(prisma.appointmentItem.create({
      data: {
        appointmentId: id,
        serviceId: haircut.id,
        staffProfileId: staffProfile.id,
        priceMinor: 3000,
        startAt: new Date(start),
        endAt: new Date(end),
        status: 'CONFIRMED'
      }
    })).rejects.toThrow(/exclusion constraint|conflicting key/i)
  })
})
