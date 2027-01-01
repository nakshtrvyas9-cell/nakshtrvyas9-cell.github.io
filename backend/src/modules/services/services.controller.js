import { sendSuccess, sendCreated } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './services.service.js'

export const list = asyncHandler(async (req, res) => {
  const result = await service.listServices(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const getOne = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getService(req.params.id))
})

export const create = asyncHandler(async (req, res) => {
  return sendCreated(res, await service.createService(req.body), 'Service created')
})

export const update = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.updateService(req.params.id, req.body), 'Service updated')
})

export const remove = asyncHandler(async (req, res) => {
  const result = await service.deleteService(req.params.id)
  return sendSuccess(res, null, result.message)
})
