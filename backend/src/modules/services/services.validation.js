import { z } from 'zod'

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  priceMinor: z.coerce.number().int().min(0),
  currency: z.string().length(3).default('USD'),
  durationMinutes: z.coerce.number().int().min(5).max(480).default(30),
  isActive: z.boolean().default(true)
})

export const updateServiceSchema = createServiceSchema.partial().refine(
  data => Object.keys(data).length > 0,
  { message: 'No fields to update' }
)
