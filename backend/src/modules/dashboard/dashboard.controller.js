import { sendSuccess } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './dashboard.service.js'

export const stats = asyncHandler(async (_req, res) => {
  return sendSuccess(res, await service.getDashboardStats())
})

export const revenue = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getRevenueReport(req.query))
})

export const appointments = asyncHandler(async (req, res) => {
  const result = await service.getAdminDashboardAppointments(req.user, req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const users = asyncHandler(async (req, res) => {
  const result = await service.getAdminUsers(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const inventory = asyncHandler(async (req, res) => {
  const result = await service.getAdminInventory(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const reports = asyncHandler(async (_req, res) => {
  return sendSuccess(res, await service.getReports())
})
