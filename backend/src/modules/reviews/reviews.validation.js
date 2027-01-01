import { z } from 'zod'

export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(2000),
  appointmentId: z.string().uuid().optional(),
  staffProfileId: z.string().uuid().optional(),
  service: z.string().trim().max(140).optional(),
  authorName: z.string().trim().max(120).optional()
})

export const updateReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(3).max(2000).optional(),
  isPublished: z.boolean().optional()
}).refine(data => Object.keys(data).length > 0, { message: 'No fields to update' })
