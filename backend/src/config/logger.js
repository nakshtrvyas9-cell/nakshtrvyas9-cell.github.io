import pino from 'pino'
import { env } from './env.js'

export const logger = pino({
  level: env.isTest ? 'silent' : env.LOG_LEVEL,
  base: { service: 'elegance-salon-api', env: env.NODE_ENV },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.password',
      'req.body.currentPassword',
      'req.body.newPassword',
      'req.body.token',
      '*.passwordHash',
      '*.tokenHash'
    ],
    censor: '[REDACTED]'
  }
})
