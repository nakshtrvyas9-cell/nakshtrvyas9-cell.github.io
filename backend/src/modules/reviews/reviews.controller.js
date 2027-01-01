import { sendSuccess, sendCreated } from '../../utils/response.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import * as service from './reviews.service.js'

export const list = asyncHandler(async (req, res) => {
  const result = await service.listReviews(req.user, req.query)
  return sendSuccess(res, result.data, null, 200, result.meta)
})

export const create = asyncHandler(async (req, res) => {
  return sendCreated(res, await service.createReview(req.body, req.user), 'Review submitted')
})

export const update = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.updateReview(req.params.id, req.body, req.user), 'Review updated')
})

export const remove = asyncHandler(async (req, res) => {
  const result = await service.deleteReview(req.params.id, req.user)
  return sendSuccess(res, null, result.message)
})
