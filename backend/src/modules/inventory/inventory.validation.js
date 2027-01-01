import { z } from 'zod'

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(140),
  sku: z.string().trim().min(2).max(64),
  category: z.string().trim().max(100).optional(),
  unit: z.string().trim().max(32).default('pcs'),
  unitPriceMinor: z.coerce.number().int().min(0).default(0),
  quantity: z.coerce.number().int().min(0).default(0),
  reorderLevel: z.coerce.number().int().min(0).default(5),
  image: z.string().max(500000).nullable().optional()
})

export const updateProductSchema = createProductSchema.partial().refine(
  data => Object.keys(data).length > 0,
  { message: 'No fields to update' }
)

export const transactionSchema = z.object({
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.coerce.number().int().min(1),
  note: z.string().trim().max(500).optional()
}).refine(data => data.type !== 'ADJUSTMENT' || data.quantity > 0, {
  message: 'Invalid adjustment quantity'
})
