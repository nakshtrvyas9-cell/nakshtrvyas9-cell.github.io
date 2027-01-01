import { env } from './config/env.js'
import { logger } from './config/logger.js'
import { connectDatabase, disconnectDatabase } from './config/prisma.js'
import app from './app.js'

let server

async function start() {
  try {
    await connectDatabase()
    server = app.listen(env.PORT, () => {
      logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Elegance Salon API listening')
    })
  } catch (err) {
    logger.fatal({ err }, 'Failed to start server')
    process.exit(1)
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down gracefully')
  if (server) {
    await new Promise(resolve => server.close(resolve))
  }
  await disconnectDatabase()
  process.exit(0)
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('unhandledRejection', err => logger.error({ err }, 'Unhandled rejection'))
process.on('uncaughtException', err => logger.fatal({ err }, 'Uncaught exception'))

start()
