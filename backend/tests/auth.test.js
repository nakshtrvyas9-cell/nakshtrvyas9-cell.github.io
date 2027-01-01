import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { prisma } from '../src/config/prisma.js'
import { hashToken } from '../src/utils/password.js'
import {
  setupTestDatabase, resetDatabase, seedFixtures,
  http, loginAs
} from './helpers.js'

describe('Authentication & Authorization', () => {
  beforeAll(setupTestDatabase)
  beforeEach(async () => { await resetDatabase(); await seedFixtures() })
  afterAll(async () => { await prisma.$disconnect() })

  it('registers a client, sets HttpOnly cookie, and returns /me', async () => {
    const res = await http('post', '/api/v1/auth/register').send({
      fullname: 'New Member',
      email: 'new.member@example.com',
      phone: '0336-1234567',
      password: 'StrongPass123!'
    })
    expect(res.status).toBe(201)
    expect(res.body.data.user.role).toBe('client')
    expect(res.body.data.user.passwordHash).toBeUndefined()
    const cookie = res.headers['set-cookie'][0]
    expect(cookie).toMatch(/HttpOnly/i)

    const me = await http('get', '/api/v1/auth/me').set('Cookie', res.headers['set-cookie'])
    expect(me.status).toBe(200)
    expect(me.body.data.user.email).toBe('new.member@example.com')
  })

  it('rejects duplicate email and weak passwords', async () => {
    const duplicate = await http('post', '/api/v1/auth/register').send({
      name: 'Duplicate', email: 'client@example.com', phone: '0300-1111111', password: 'StrongPass123!'
    })
    expect(duplicate.status).toBe(409)

    const weak = await http('post', '/api/v1/auth/register').send({
      name: 'Weak', email: 'weak@example.com', phone: '0300-2222222', password: '123'
    })
    expect(weak.status).toBe(400)
  })

  it('logs in with seeded admin/staff credentials and rejects wrong passwords', async () => {
    const admin = await http('post', '/api/v1/auth/login').send({ email: 'admin@admin.com', password: 'admin' })
    expect(admin.status).toBe(200)
    expect(admin.body.data.user.role).toBe('admin')

    const staff = await http('post', '/api/v1/auth/login').send({ email: 'john@elegancesalon.com', password: 'staff123' })
    expect(staff.status).toBe(200)
    expect(staff.body.data.user.accountRole).toBe('staff')
    expect(staff.body.data.user.schedule.monday.start).toBe('09:00')

    const bad = await http('post', '/api/v1/auth/login').send({ email: 'admin@admin.com', password: 'wrong' })
    expect(bad.status).toBe(401)
  })

  it('invalidates session on logout', async () => {
    const agent = await loginAs('admin@admin.com', 'admin')
    const before = await agent.get('/api/v1/auth/me').set('Origin', 'http://localhost:5173')
    expect(before.status).toBe(200)

    const logout = await agent.post('/api/v1/auth/logout').set('Origin', 'http://localhost:5173')
    expect(logout.status).toBe(200)

    const after = await agent.get('/api/v1/auth/me').set('Origin', 'http://localhost:5173')
    expect(after.status).toBe(401)
  })

  it('enforces RBAC on admin routes', async () => {
    const client = await loginAs('client@example.com', 'client123')
    const res = await client.get('/api/v1/admin/dashboard/stats').set('Origin', 'http://localhost:5173')
    expect(res.status).toBe(403)

    const staff = await loginAs('john@elegancesalon.com', 'staff123')
    const staffRes = await staff.post('/api/v1/services')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Unauthorized', category: 'Hair', priceMinor: 1000 })
    expect(staffRes.status).toBe(403)
  })

  it('never stores plain-text passwords or raw session tokens', async () => {
    const user = await prisma.user.findUnique({ where: { email: 'admin@admin.com' } })
    expect(user.passwordHash).not.toBe('admin')
    expect(user.passwordHash.startsWith('$2')).toBe(true)

    const login = await http('post', '/api/v1/auth/login').send({ email: 'admin@admin.com', password: 'admin' })
    const rawToken = login.headers['set-cookie'][0].split(';')[0].split('=')[1]
    const sessions = await prisma.session.findMany({ where: { userId: user.id } })
    expect(sessions.length).toBeGreaterThan(0)
    expect(sessions[0].tokenHash).toBe(hashToken(rawToken))
    expect(sessions[0].tokenHash).not.toBe(rawToken)
  })

  it('handles forgot-password and reset-password flow', async () => {
    const forgot = await http('post', '/api/v1/auth/forgot-password').send({ email: 'client@example.com' })
    expect(forgot.status).toBe(200)

    // Unknown emails return the same generic response (anti-enumeration)
    const unknown = await http('post', '/api/v1/auth/forgot-password').send({ email: 'nobody@example.com' })
    expect(unknown.body.message).toBe(forgot.body.message)

    // Create a reset token directly (SMTP is disabled in test env)
    const { generateOpaqueToken } = await import('../src/utils/password.js')
    const raw = generateOpaqueToken()
    const client = await prisma.user.findUnique({ where: { email: 'client@example.com' } })
    await prisma.passwordResetToken.create({
      data: { userId: client.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 60000) }
    })

    const reset = await http('post', '/api/v1/auth/reset-password').send({ token: raw, password: 'NewSecurePass123!' })
    expect(reset.status).toBe(200)

    const loginOld = await http('post', '/api/v1/auth/login').send({ email: 'client@example.com', password: 'client123' })
    expect(loginOld.status).toBe(401)
    const loginNew = await http('post', '/api/v1/auth/login').send({ email: 'client@example.com', password: 'NewSecurePass123!' })
    expect(loginNew.status).toBe(200)
  })
})
