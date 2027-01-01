import { sendSuccess, sendCreated } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './staff.service.js'

export const list = asyncHandler(async (req, res) => {
  const result = await service.listStaff(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const getOne = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getStaff(req.params.id))
})

export const create = asyncHandler(async (req, res) => {
  return sendCreated(res, await service.createStaff(req.body), 'Staff member added')
})

export const update = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.updateStaff(req.params.id, req.body), 'Staff member updated')
})

export const remove = asyncHandler(async (req, res) => {
  const result = await service.deleteStaff(req.params.id)
  return sendSuccess(res, null, result.message)
})

export const getAppointments = asyncHandler(async (req, res) => {
  const result = await service.getStaffAppointments(req.params.id, req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const updateAvailability = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.setAvailability(req.params.id, req.body.availability), 'Availability updated')
})
