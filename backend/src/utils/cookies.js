import { env } from '../config/env.js'

export function sessionCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: maxAgeMs
  }
}

export function clearCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/'
  }
}

export function setSessionCookie(res, token, maxAgeMs) {
  res.cookie(env.SESSION_COOKIE_NAME, token, sessionCookieOptions(maxAgeMs))
}

export function clearSessionCookie(res) {
  res.clearCookie(env.SESSION_COOKIE_NAME, clearCookieOptions())
}
