import { execFileSync } from 'node:child_process'
import request from 'supertest'
import app from '../src/app.js'
import { prisma } from '../src/config/prisma.js'
import { env } from '../src/config/env.js'
import { hashPassword } from '../src/utils/password.js'

const ORIGIN = env.allowedOrigins[0]

export async function setupTestDatabase() {
  const dbUrl = env.TEST_DATABASE_URL || env.DATABASE_URL
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  execFileSync(npx, ['prisma', 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: dbUrl },
    stdio: 'pipe',
    shell: process.platform === 'win32'
  })
}

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "InventoryTransaction", "Product", "Review", "AppointmentItem",
      "Appointment", "StaffTimeOff", "StaffAvailability", "StaffService",
      "StaffProfile", "PasswordResetToken", "Session", "Service", "User"
    CASCADE
  `)
}

export function http(method, path) {
  const agent = request(app)[method](path)
  return agent.set('Origin', ORIGIN)
}

export async function loginAs(email, password) {
  const agent = request.agent(app)
  const res = await agent
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .send({ email, password })
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`)
  return agent
}

let fixtures = null

export async function seedFixtures() {
  const adminHash = await hashPassword('admin')
  const staffHash = await hashPassword('staff123')
  const clientHash = await hashPassword('client123')

  const admin = await prisma.user.create({
    data: { name: 'Admin User', email: 'admin@admin.com', phone: '+923001234567', passwordHash: adminHash, role: 'ADMIN' }
  })
  const client = await prisma.user.create({
    data: { name: 'Test Client', email: 'client@example.com', phone: '0336-3090793', passwordHash: clientHash, role: 'CLIENT' }
  })
  const staffUser = await prisma.user.create({
    data: { name: 'John Doe', email: 'john@elegancesalon.com', phone: '+1234567890', passwordHash: staffHash, role: 'STAFF' }
  })
  const staffProfile = await prisma.staffProfile.create({
    data: {
      id: staffUser.id, userId: staffUser.id, jobTitle: 'Senior Stylist',
      specialties: ['Haircut', 'Beard Trim', 'Hair Color'],
      commissionRate: 0.4, rating: 4.8, experience: '5 years', status: 'ACTIVE'
    }
  })
  const secondStaffUser = await prisma.user.create({
    data: { name: 'Mike Ross', email: 'mike@elegancesalon.com', phone: '+1234567892', passwordHash: staffHash, role: 'STAFF' }
  })
  const secondStaffProfile = await prisma.staffProfile.create({
    data: {
      id: secondStaffUser.id, userId: secondStaffUser.id, jobTitle: 'Senior Barber',
      specialties: ['Haircut', 'Beard Trim'],
      commissionRate: 0.3, rating: 4.6, experience: '2 years', status: 'ACTIVE'
    }
  })

  for (const profile of [staffProfile, secondStaffProfile]) {
    for (let day = 1; day <= 6; day++) {
      await prisma.staffAvailability.create({
        data: { staffProfileId: profile.id, dayOfWeek: day, startTime: '09:00', endTime: '20:00', isAvailable: true }
      })
    }
  }

  const haircut = await prisma.service.create({
    data: { name: 'Haircut', category: 'Hair Services', priceMinor: 3000, durationMinutes: 30 }
  })
  const beardTrim = await prisma.service.create({
    data: { name: 'Beard Trim', category: 'Hair Services', priceMinor: 1500, durationMinutes: 20 }
  })
  const facial = await prisma.service.create({
    data: { name: 'Gold Facial', category: 'Skin', priceMinor: 6000, durationMinutes: 60 }
  })

  await prisma.staffService.createMany({
    data: [
      { staffProfileId: staffProfile.id, serviceId: haircut.id },
      { staffProfileId: staffProfile.id, serviceId: beardTrim.id },
      { staffProfileId: staffProfile.id, serviceId: facial.id },
      { staffProfileId: secondStaffProfile.id, serviceId: haircut.id },
      { staffProfileId: secondStaffProfile.id, serviceId: beardTrim.id }
    ]
  })

  const product = await prisma.product.create({
    data: { name: 'Beard Oil', sku: 'TEST-OIL-001', quantity: 10, reorderLevel: 5 }
  })

  fixtures = {
    admin, client, staffUser, staffProfile,
    secondStaffUser, secondStaffProfile,
    haircut, beardTrim, facial, product
  }
  return fixtures
}

export function getFixtures() {
  return fixtures
}

/** Returns the next upcoming non-Sunday YYYY-MM-DD date. */
export function nextBusinessDate(offsetDays = 1) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + offsetDays)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

export function guestBookingPayload(overrides = {}) {
  return {
    name: 'Walk In Customer',
    email: 'walkin@example.com',
    phoneNumber: '0336-3090793',
    date: nextBusinessDate(),
    time: '12:00',
    serviceNames: ['Haircut'],
    ...overrides
  }
}
