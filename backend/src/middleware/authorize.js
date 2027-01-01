import { ApiError } from '../utils/ApiError.js'

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized())
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden())
    }
    next()
  }
}

export function assertSelfOrAdmin(req, targetUserId) {
  if (!req.user) throw ApiError.unauthorized()
  if (req.user.role === 'ADMIN') return
  if (targetUserId && targetUserId !== req.user.id) throw ApiError.forbidden()
}
