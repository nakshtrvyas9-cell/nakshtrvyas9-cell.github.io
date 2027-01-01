import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config()

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().default('/api/v1'),
  APP_NAME: z.string().default('Elegance Salon'),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  SESSION_COOKIE_NAME: z.string().default('elegance_session'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform(v => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(16).default(12),
  RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('Elegance Salon <no-reply@elegancesalon.com>'),
  CLIENT_APP_URL: z.string().default('http://localhost:5173'),
  SALON_TIMEZONE: z.string().default('Asia/Karachi'),
  SALON_BOOKING_OPEN_HOUR: z.coerce.number().int().min(0).max(23).default(11),
  SALON_BOOKING_CLOSE_HOUR: z.coerce.number().int().min(1).max(24).default(20),
  SALON_CURRENCY: z.string().default('USD'),
  LOG_LEVEL: z.string().default('info')
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  allowedOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
})
