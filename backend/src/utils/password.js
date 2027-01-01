import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { env } from '../config/env.js'

export async function hashPassword(plain) {
  return bcrypt.hash(plain, env.BCRYPT_ROUNDS)
}

export async function verifyPassword(plain, hash) {
  if (!hash) return false
  return bcrypt.compare(plain, hash)
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url')
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}
