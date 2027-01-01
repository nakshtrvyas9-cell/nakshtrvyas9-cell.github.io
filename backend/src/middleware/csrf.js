import { env } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * CSRF defense for cookie-authenticated state-changing requests:
 * 1. Only explicitly allowed CORS origins may send credentials.
 * 2. Browser requests must present a matching Origin (or Referer) header.
 */
export function csrfGuard(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next()
  if (env.isTest) return next()

  const origin = req.get('origin')
  if (origin) {
    if (!env.allowedOrigins.includes(origin)) {
      return next(ApiError.forbidden('Request origin is not allowed.'))
    }
    return next()
  }

  const referer = req.get('referer')
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin
      if (!env.allowedOrigins.includes(refererOrigin)) {
        return next(ApiError.forbidden('Request referer is not allowed.'))
      }
      return next()
    } catch {
      return next(ApiError.forbidden('Invalid request referer.'))
    }
  }

  // Non-browser clients (e.g. curl / health checks) are allowed without Origin
  // only when no cookie credential is attached.
  if (req.get('cookie')) {
    return next(ApiError.forbidden('Origin header required for cookie-authenticated requests.'))
  }
  return next()
}
