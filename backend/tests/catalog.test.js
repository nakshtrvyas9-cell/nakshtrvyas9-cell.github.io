import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { prisma } from '../src/config/prisma.js'
import { setupTestDatabase, resetDatabase, seedFixtures, http, loginAs } from './helpers.js'

describe('Services, Staff, Reviews & Inventory APIs', () => {
  let admin, client

  beforeAll(setupTestDatabase)
  beforeEach(async () => {
    await resetDatabase()
    await seedFixtures()
    admin = await loginAs('admin@admin.com', 'admin')
    client = await loginAs('client@example.com', 'client123')
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('lists, creates, updates and soft-deletes services with admin authorization', async () => {
    const list = await http('get', '/api/v1/services?limit=5')
    expect(list.status).toBe(200)
    expect(list.body.data.length).toBe(3)
    expect(list.body.meta.total).toBe(3)

    const created = await admin.post('/api/v1/services').set('Origin', 'http://localhost:5173').send({
      name: 'Hot Towel Shave', category: 'Shaving', priceMinor: 2500, durationMinutes: 30
    })
    expect(created.status).toBe(201)
    expect(created.body.data.price).toBe('$25')

    const updated = await admin.patch(`/api/v1/services/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .send({ priceMinor: 2800 })
    expect(updated.status).toBe(200)
    expect(updated.body.data.priceMinor).toBe(2800)

    const forbidden = await client.post('/api/v1/services')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Nope', category: 'Hair', priceMinor: 1000 })
    expect(forbidden.status).toBe(403)
  })

  it('creates staff with hashed password, availability, and specialty links', async () => {
    const res = await admin.post('/api/v1/staff').set('Origin', 'http://localhost:5173').send({
      name: 'Nora Lane',
      email: 'nora@elegancesalon.com',
      phone: '+1234567899',
      password: 'staffpass123',
      jobTitle: 'Nail Technician',
      specialties: ['Haircut'],
      commission: 0.25,
      availability: [
        { dayOfWeek: 1, startTime: '10:00', endTime: '18:00', isAvailable: true },
        { dayOfWeek: 2, startTime: '10:00', endTime: '18:00', isAvailable: true }
      ]
    })
    expect(res.status).toBe(201)
    expect(res.body.data.accountRole).toBe('staff')
    expect(res.body.data.schedule.monday).toEqual({ start: '10:00', end: '18:00' })

    const dbUser = await prisma.user.findUnique({ where: { email: 'nora@elegancesalon.com' } })
    expect(dbUser.passwordHash).not.toBe('staffpass123')

    const login = await http('post', '/api/v1/auth/login').send({ email: 'nora@elegancesalon.com', password: 'staffpass123' })
    expect(login.status).toBe(200)
  })

  it('restricts staff self-update from modifying status, rating or commission', async () => {
    const staff = await loginAs('john@elegancesalon.com', 'staff123')
    const me = await staff.get('/api/v1/auth/me').set('Origin', 'http://localhost:5173')
    const staffId = me.body.data.user.id
    const profile = await prisma.staffProfile.findUnique({ where: { userId: staffId } })

    const res = await staff.patch(`/api/v1/staff/${profile.id}`)
      .set('Origin', 'http://localhost:5173')
      .send({ status: 'INACTIVE', rating: 5, commission: 1, experience: '8 years' })
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('active')
    expect(res.body.data.commission).toBe(0.4)
    expect(res.body.data.experience).toBe('8 years')
  })

  it('allows clients to create and update reviews but not publish them', async () => {
    const review = await client.post('/api/v1/reviews').set('Origin', 'http://localhost:5173').send({
      rating: 5, comment: 'Excellent service and very professional staff.'
    })
    expect(review.status).toBe(201)

    const patch = await client.patch(`/api/v1/reviews/${review.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .send({ comment: 'Updated review text', isPublished: false })
    expect(patch.status).toBe(200)
    expect(patch.body.data.isPublished).toBe(true)
    expect(patch.body.data.comment).toBe('Updated review text')
  })

  it('tracks inventory transactions atomically and blocks negative stock', async () => {
    const { product } = await import('./helpers.js').then(m => m.getFixtures())

    const add = await admin.post(`/api/v1/inventory/${product.id}/transactions`)
      .set('Origin', 'http://localhost:5173')
      .send({ type: 'IN', quantity: 5, note: 'Restock' })
    expect(add.status).toBe(200)
    expect(add.body.data.quantity).toBe(15)

    const tooMuch = await admin.post(`/api/v1/inventory/${product.id}/transactions`)
      .set('Origin', 'http://localhost:5173')
      .send({ type: 'OUT', quantity: 100 })
    expect(tooMuch.status).toBe(400)

    const transactions = await admin.get('/api/v1/inventory/transactions').set('Origin', 'http://localhost:5173')
    expect(transactions.status).toBe(200)
    expect(transactions.body.data.length).toBe(1)
  })
})
