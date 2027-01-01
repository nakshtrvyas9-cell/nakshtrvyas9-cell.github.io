import { z } from 'zod'

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(120).optional()
})

export function getPagination(query) {
  const parsed = paginationSchema.parse(query)
  const skip = (parsed.page - 1) * parsed.limit
  return { ...parsed, skip, take: parsed.limit }
}

export function buildMeta({ page, limit, total, totalPages }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    hasNext: page * limit < total,
    hasPrev: page > 1
  }
}
