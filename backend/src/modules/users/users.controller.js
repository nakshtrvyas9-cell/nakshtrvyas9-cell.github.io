import { sendSuccess } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { getUserById, updateProfile, getMyAppointments } from './users.service.js'

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, await getUserById(req.user.id))
})

export const patchMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, await updateProfile(req.user.id, req.body), 'Profile updated')
})

export const getMyBookings = asyncHandler(async (req, res) => {
  const result = await getMyAppointments(req.user.id, req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})
