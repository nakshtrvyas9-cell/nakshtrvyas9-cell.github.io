import { Prisma } from '@prisma/client'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'
import { ApiError } from '../utils/ApiError.js'

export function notFoundHandler(_req, _res, next) {
  next(ApiError.notFound('Endpoint not found'))
}

export function errorHandler(err, req, res, _next) {
  if (res.headersSent) return

  // CORS errors
  if (err?.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ success: false, error: { code: 'CORS_FORBIDDEN', message: err.message } })
  }

  let error = err
  if (!(err instanceof ApiError)) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      switch (err.code) {
        case 'P2002':
          error = ApiError.conflict('A record with this unique value already exists.')
          break
        case 'P2003':
          error = ApiError.badRequest('Referenced record does not exist.')
          break
        case 'P2025':
          error = ApiError.notFound('Resource not found.')
          break
        case '23P01':
          error = ApiError.conflict('The selected stylist is already booked at this time. Please choose another slot.')
          break
        case 'P2034':
          error = ApiError.conflict('Booking conflict detected. Please retry your request.')
          break
        default:
          logger.error({ err, code: err.code }, 'Unhandled Prisma error')
          error = ApiError.internal()
      }
    } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      error = ApiError.badRequest('Malformed JSON body.')
    } else {
      logger.error({ err }, 'Unhandled error')
      error = ApiError.internal()
    }
  }

  const response = {
    success: false,
    error: {
      code: error.code,
      message: error.message
    }
  }
  if (error.details) response.error.details = error.details
  if (!env.isProduction && error instanceof ApiError && error.statusCode >= 500) {
    response.error.stack = error.stack
  }

  res.status(error.statusCode).json(response)
}
