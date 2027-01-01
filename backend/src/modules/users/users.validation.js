import { z } from 'zod'
import { emailSchema, phoneSchema } from '../auth/auth.validation.js'

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: emailSchema.optional(),
  phone: phoneSchema.optional(),
  avatar: z.string().max(500000).nullable().optional()
}).refine(data => Object.keys(data).length > 0, { message: 'No fields to update' })
