import { sendSuccess, sendCreated } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './inventory.service.js'

export const list = asyncHandler(async (req, res) => {
  const result = await service.listProducts(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const getOne = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getProduct(req.params.id))
})

export const create = asyncHandler(async (req, res) => {
  return sendCreated(res, await service.createProduct(req.body), 'Product created')
})

export const update = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.updateProduct(req.params.id, req.body), 'Product updated')
})

export const remove = asyncHandler(async (req, res) => {
  const result = await service.deleteProduct(req.params.id)
  return sendSuccess(res, null, result.message)
})

export const transact = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.recordTransaction(req.params.id, req.body, req.user), 'Stock updated')
})

export const transactions = asyncHandler(async (req, res) => {
  const result = await service.listTransactions(req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})
