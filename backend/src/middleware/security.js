import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import pinoHttp from 'pino-http'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

export const securityHeaders = helmet({
  contentSecurityPolicy: env.isProduction ? undefined : false,
  crossOriginEmbedderPolicy: false
})

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Same-origin or non-browser clients (curl, server-to-server) have no Origin header.
    if (!origin) return callback(null, true)
    if (env.allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin not allowed by CORS'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'X-Requested-With']
})

export const httpLogger = pinoHttp({
  logger,
  autoLogging: !env.isTest,
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error'
    if (res.statusCode >= 400) return 'warn'
    return 'info'
  }
})

export const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10000 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later.' } }
})

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try again later.' } }
})
