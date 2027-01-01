import { prisma } from '../../config/prisma.js'
import { env } from '../../config/env.js'
import { ApiError } from '../../utils/ApiError.js'
import { hashPassword, verifyPassword, generateOpaqueToken, hashToken } from '../../utils/password.js'
import { mapUserToUi } from '../../utils/mappers.js'
import { sendPasswordResetEmail } from '../../utils/mailer.js'

export async function createSession(userId, req, rememberMe = false) {
  const token = generateOpaqueToken()
  const ttlDays = rememberMe ? 30 : env.SESSION_TTL_DAYS
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000)
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      ipAddress: req.ip?.slice(0, 64) || null,
      userAgent: req.get('user-agent')?.slice(0, 500) || null
    }
  })
  return { token, expiresAt, maxAgeMs: ttlDays * 24 * 60 * 60 * 1000 }
}

export async function registerUser(data, req) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: data.email }, ...(data.phone ? [{ phone: data.phone }] : [])] }
  })
  if (existing) {
    throw ApiError.conflict(existing.email === data.email
      ? 'An account with this email already exists.'
      : 'An account with this phone number already exists.')
  }

  const user = await prisma.user.create({
    data: {
      name: data.fullname || data.name,
      email: data.email,
      phone: data.phone || null,
      passwordHash: await hashPassword(data.password),
      role: 'CLIENT'
    },
    include: { staffProfile: { include: { availability: true } } }
  })

  const session = await createSession(user.id, req)
  return { user: mapUserToUi(user), ...session }
}

export async function loginUser({ email, password, rememberMe }, req) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { staffProfile: { include: { availability: true } } }
  })
  if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
    throw ApiError.unauthorized('Invalid email or password')
  }
  const session = await createSession(user.id, req, rememberMe)
  return { user: mapUserToUi(user), ...session }
}

export async function revokeSession(token) {
  if (!token) return
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
}

export async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (user?.isActive) {
    const token = generateOpaqueToken()
    const expiresAt = new Date(Date.now() + env.RESET_TOKEN_TTL_MINUTES * 60 * 1000)
    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt }
    })
    const resetUrl = `${env.CLIENT_APP_URL}/reset-password?token=${encodeURIComponent(token)}`
    await sendPasswordResetEmail(user.email, resetUrl)
  }
  // Always return the same message to avoid account enumeration.
  return { message: 'If an account exists for that email, a password reset link has been sent.' }
}

export async function resetPassword({ token, password }) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) }
  })
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw ApiError.badRequest('This password reset link is invalid or has expired.')
  }

  const passwordHash = await hashPassword(password)
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.session.deleteMany({ where: { userId: record.userId } })
  ])
  return { message: 'Password has been reset. Please log in again.' }
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect.')
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } }),
    prisma.session.deleteMany({ where: { userId } })
  ])
  return { message: 'Password updated. Please log in again.' }
}
