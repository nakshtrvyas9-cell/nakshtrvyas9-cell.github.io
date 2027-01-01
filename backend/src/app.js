import express from 'express'
import cookieParser from 'cookie-parser'
import { env } from './config/env.js'
import { prisma } from './config/prisma.js'
import { asyncHandler } from './utils/asyncHandler.js'
import { sendSuccess } from './utils/response.js'
import {
  securityHeaders, corsMiddleware, httpLogger, globalRateLimit
} from './middleware/security.js'
import { csrfGuard } from './middleware/csrf.js'
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js'

import authRoutes from './modules/auth/auth.routes.js'
import userRoutes from './modules/users/users.routes.js'
import serviceRoutes from './modules/services/services.routes.js'
import staffRoutes from './modules/staff/staff.routes.js'
import appointmentRoutes from './modules/appointments/appointments.routes.js'
import reviewRoutes from './modules/reviews/reviews.routes.js'
import inventoryRoutes from './modules/inventory/inventory.routes.js'
import dashboardRoutes from './modules/dashboard/dashboard.routes.js'

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use(securityHeaders)
app.use(corsMiddleware)
app.use(httpLogger)
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true, limit: '1mb' }))
app.use(cookieParser())
app.use(globalRateLimit)
app.use(csrfGuard)

const healthCheck = asyncHandler(async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`
  return sendSuccess(res, { status: 'ok', service: env.APP_NAME, uptime: process.uptime() })
})

app.get('/health', healthCheck)

const api = express.Router()
api.get('/health', healthCheck)
api.use('/auth', authRoutes)
api.use('/users', userRoutes)
api.use('/services', serviceRoutes)
api.use('/staff', staffRoutes)
api.use('/appointments', appointmentRoutes)
api.use('/reviews', reviewRoutes)
api.use('/inventory', inventoryRoutes)
api.use('/admin', dashboardRoutes)

app.use(env.API_PREFIX, api)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
