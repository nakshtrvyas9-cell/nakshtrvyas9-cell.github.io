import { prisma } from '../config/prisma.js'
import { env } from '../config/env.js'
import { hashToken } from '../utils/password.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME]
  if (!token) throw ApiError.unauthorized()

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: { staffProfile: true }
      }
    }
  })

  if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
    throw ApiError.unauthorized('Session expired or invalid. Please log in again.')
  }

  req.session = session
  req.user = session.user
  next()
})

export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME]
  if (!token) return next()
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { staffProfile: true } } }
  })
  if (session && session.expiresAt > new Date() && session.user.isActive) {
    req.session = session
    req.user = session.user
  }
  next()
})
