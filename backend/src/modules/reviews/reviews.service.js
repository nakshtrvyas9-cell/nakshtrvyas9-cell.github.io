import { prisma } from '../../config/prisma.js'
import { ApiError } from '../../utils/ApiError.js'
import { mapReviewToUi } from '../../utils/mappers.js'
import { getPagination, buildMeta } from '../../utils/pagination.js'

export async function listReviews(user, query) {
  const { page, limit, skip, sortBy, sortOrder } = getPagination(query)
  const includeAll = user && user.role !== 'CLIENT' && query.includeUnpublished === 'true'
  const where = {
    ...(includeAll ? {} : { isPublished: true }),
    ...(query.staffProfileId ? { staffProfileId: query.staffProfileId } : {})
  }
  const [total, rows] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy: { [['createdAt', 'rating'].includes(sortBy) ? sortBy : 'createdAt']: sortOrder },
      skip,
      take: limit
    })
  ])
  return { data: rows.map(mapReviewToUi), meta: buildMeta({ page, limit, total }) }
}

export async function createReview(data, user) {
  if (data.appointmentId) {
    const appointment = await prisma.appointment.findUnique({ where: { id: data.appointmentId } })
    if (!appointment) throw ApiError.notFound('Appointment not found')
    if (user.role === 'CLIENT' &&
      appointment.clientId !== user.id &&
      appointment.clientEmail.toLowerCase() !== user.email.toLowerCase()) {
      throw ApiError.forbidden('You can only review your own appointments.')
    }
  }
  const review = await prisma.review.create({
    data: {
      authorName: data.authorName || user.name,
      rating: data.rating,
      comment: data.comment,
      service: data.service,
      appointmentId: data.appointmentId,
      staffProfileId: data.staffProfileId,
      clientId: user.id,
      isPublished: true
    }
  })
  return mapReviewToUi(review)
}

async function getReviewRecord(id) {
  const review = await prisma.review.findUnique({ where: { id } })
  if (!review) throw ApiError.notFound('Review not found')
  return review
}

export async function updateReview(id, data, user) {
  const review = await getReviewRecord(id)
  if (user.role !== 'ADMIN' && review.clientId !== user.id) {
    throw ApiError.forbidden('You can only edit your own reviews.')
  }
  if (user.role !== 'ADMIN') delete data.isPublished
  const updated = await prisma.review.update({ where: { id }, data })
  return mapReviewToUi(updated)
}

export async function deleteReview(id, user) {
  const review = await getReviewRecord(id)
  if (user.role !== 'ADMIN' && review.clientId !== user.id) {
    throw ApiError.forbidden('You can only delete your own reviews.')
  }
  await prisma.review.delete({ where: { id } })
  return { message: 'Review deleted.' }
}
