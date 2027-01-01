import { z } from 'zod'
import { emailSchema, phoneSchema } from '../auth/auth.validation.js'
import { APPOINTMENT_STATUS } from '../../config/constants.js'

const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
const uuidSchema = z.string().uuid()

export const serviceRefSchema = z.union([
  uuidSchema,
  z.object({
    id: uuidSchema.optional(),
    name: z.string().trim().min(1).max(140).optional(),
    price: z.string().optional()
  }).refine(v => Boolean(v.id || v.name), { message: 'Service id or name is required' })
])

export const createAppointmentSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: emailSchema,
  phoneNumber: phoneSchema.optional(),
  phone: phoneSchema.optional(),
  date: localDateSchema,
  time: timeSchema,
  message: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(2000).optional(),
  services: z.array(serviceRefSchema).min(1, 'Select at least one service').max(10).optional(),
  serviceNames: z.array(z.string().trim().min(1).max(140)).min(1).max(10).optional(),
  selectedService: z.array(z.object({
    name: z.string().trim().min(1),
    price: z.string().optional()
  })).min(1).max(10).optional(),
  preferredStaffId: uuidSchema.optional()
}).refine(
  data => Boolean(data.services?.length || data.serviceNames?.length || data.selectedService?.length),
  { message: 'Select at least one service', path: ['services'] }
)

export const availabilityQuerySchema = z.object({
  date: localDateSchema,
  time: timeSchema.optional(),
  serviceName: z.string().trim().min(1).optional(),
  serviceId: uuidSchema.optional()
}).refine(data => Boolean(data.serviceName || data.serviceId), {
  message: 'serviceName or serviceId is required'
})

export const listAppointmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['createdAt', 'startAt', 'localDate', 'status', 'totalMinor']).default('startAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  status: z.string().optional(),
  date: localDateSchema.optional(),
  dateFrom: localDateSchema.optional(),
  dateTo: localDateSchema.optional(),
  staffId: uuidSchema.optional(),
  search: z.string().trim().max(120).optional()
})

export const updateAppointmentSchema = z.object({
  status: z.nativeEnum(APPOINTMENT_STATUS).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  clientName: z.string().trim().min(2).max(120).optional(),
  clientEmail: emailSchema.optional(),
  clientPhone: phoneSchema.optional(),
  date: localDateSchema.optional(),
  time: timeSchema.optional(),
  items: z.array(z.object({
    serviceId: uuidSchema,
    staffProfileId: uuidSchema.optional()
  })).min(1).max(10).optional()
}).refine(data => Object.keys(data).length > 0, { message: 'No fields to update' })

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(500).optional()
})

export const rescheduleAppointmentSchema = z.object({
  date: localDateSchema,
  time: timeSchema,
  preferredStaffId: uuidSchema.optional()
})
