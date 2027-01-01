import { z } from 'zod'
import { emailSchema, phoneSchema, passwordSchema } from '../auth/auth.validation.js'

const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')

export const availabilitySchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: timeString,
  endTime: timeString,
  isAvailable: z.boolean().default(true)
}).refine(data => data.startTime < data.endTime, {
  message: 'endTime must be after startTime',
  path: ['endTime']
})

export const availabilityBulkSchema = z.object({
  availability: z.array(availabilitySchema).max(7)
})

export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  jobTitle: z.string().trim().min(2).max(120),
  specialtyInput: z.array(z.string().trim().min(1).max(140)).optional(),
  specialties: z.array(z.string().trim().min(1).max(140)).default([]),
  experience: z.string().trim().max(60).optional(),
  commission: z.coerce.number().min(0).max(1).optional().default(0),
  rating: z.coerce.number().min(0).max(5).optional().default(0),
  avatar: z.string().max(500000).nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']).optional().default('ACTIVE'),
  availability: z.array(availabilitySchema).max(7).optional()
})

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: emailSchema.optional(),
  phone: phoneSchema.optional(),
  password: passwordSchema.optional(),
  jobTitle: z.string().trim().min(2).max(120).optional(),
  specialties: z.array(z.string().trim().min(1).max(140)).optional(),
  experience: z.string().trim().max(60).optional(),
  commission: z.coerce.number().min(0).max(1).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  avatar: z.string().max(500000).nullable().optional(),
  bio: z.string().trim().max(1000).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']).optional()
}).refine(data => Object.keys(data).length > 0, { message: 'No fields to update' })
