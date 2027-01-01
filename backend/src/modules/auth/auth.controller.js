import { env } from '../../config/env.js'
import { setSessionCookie, clearSessionCookie } from '../../utils/cookies.js'
import { sendSuccess } from '../../utils/response.js'
import { mapUserToUi } from '../../utils/mappers.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import {
  registerUser, loginUser, revokeSession,
  requestPasswordReset, resetPassword, changePassword
} from './auth.service.js'

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body, req)
  setSessionCookie(res, result.token, result.maxAgeMs)
  return sendSuccess(res, { user: result.user }, 'Registration successful', 201)
})

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body, req)
  setSessionCookie(res, result.token, result.maxAgeMs)
  return sendSuccess(res, { user: result.user }, 'Logged in successfully')
})

export const logout = asyncHandler(async (req, res) => {
  await revokeSession(req.cookies?.[env.SESSION_COOKIE_NAME])
  clearSessionCookie(res)
  return sendSuccess(res, null, 'Logged out successfully')
})

export const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: mapUserToUi(req.user) })
})

export const session = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user ? mapUserToUi(req.user) : null })
})

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await requestPasswordReset(req.body.email)
  return sendSuccess(res, null, result.message)
})

export const reset = asyncHandler(async (req, res) => {
  const result = await resetPassword(req.body)
  return sendSuccess(res, null, result.message)
})

export const changeOwnPassword = asyncHandler(async (req, res) => {
  const result = await changePassword(req.user.id, req.body)
  clearSessionCookie(res)
  return sendSuccess(res, null, result.message)
})
