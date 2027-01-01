import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

let transporter = null

function getTransporter() {
  if (!env.SMTP_HOST) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined
    })
  }
  return transporter
}

export async function sendPasswordResetEmail(to, resetUrl) {
  const text = `Reset your Elegance Salon password by opening this link:\n${resetUrl}\n\nThis link expires in ${env.RESET_TOKEN_TTL_MINUTES} minutes. If you did not request this, ignore this email.`
  const html = `<p>Reset your Elegance Salon password:</p><p><a href="${resetUrl}">Click here to reset your password</a></p><p>This link expires in ${env.RESET_TOKEN_TTL_MINUTES} minutes. If you did not request this, ignore this email.</p>`
  const mailer = getTransporter()
  if (!mailer) {
    if (!env.isProduction) {
      logger.info({ to, resetUrl }, 'Password reset link (SMTP not configured, development mode)')
    }
    return { delivered: false }
  }
  await mailer.sendMail({ from: env.SMTP_FROM, to, subject: 'Reset your Elegance Salon password', text, html })
  return { delivered: true }
}
