import { sendSuccess, sendCreated } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './appointments.service.js'

export const list = asyncHandler(async (req, res) => {
  const result = await service.listAppointments(req.user, req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const availability = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getAvailability(req.query))
})

export const getOne = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getAppointment(req.params.id, req.user))
})

export const create = asyncHandler(async (req, res) => {
  return sendCreated(res, await service.createAppointment(req.body, req.user), 'Booking created')
})

export const update = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.updateAppointment(req.params.id, req.body, req.user), 'Appointment updated')
})

export const cancel = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.cancelAppointment(req.params.id, req.body, req.user), 'Appointment cancelled')
})

export const reschedule = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.rescheduleAppointment(req.params.id, req.body, req.user), 'Appointment rescheduled')
})

export const remove = asyncHandler(async (req, res) => {
  const result = await service.deleteAppointment(req.params.id, req.user)
  return sendSuccess(res, null, result.message)
})
