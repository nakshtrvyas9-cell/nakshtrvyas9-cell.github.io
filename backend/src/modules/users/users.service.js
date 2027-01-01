import { prisma } from '../../config/prisma.js'
import { ApiError } from '../../utils/ApiError.js'
import { mapUserToUi, mapAppointmentToUi } from '../../utils/mappers.js'
import { getPagination, buildMeta } from '../../utils/pagination.js'

const userInclude = { staffProfile: { include: { availability: true } } }

export async function getUserById(id) {
  const user = await prisma.user.findUnique({ where: { id }, include: userInclude })
  if (!user) throw ApiError.notFound('User not found')
  return mapUserToUi(user)
}

export async function updateProfile(userId, data) {
  const existing = await prisma.user.findUnique({ where: { id: userId } })
  if (!existing) throw ApiError.notFound('User not found')
  if (data.email && data.email !== existing.email) {
    const conflict = await prisma.user.findUnique({ where: { email: data.email } })
    if (conflict) throw ApiError.conflict('Email address is already in use.')
  }
  if (data.phone && data.phone !== existing.phone) {
    const conflict = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (conflict) throw ApiError.conflict('Phone number is already in use.')
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data,
    include: userInclude
  })
  return mapUserToUi(user)
}

export async function getMyAppointments(userId, query) {
  const { page, limit, skip, sortBy, sortOrder, search } = getPagination(query)
  const allowedSort = new Set(['createdAt', 'startAt', 'status', 'localDate'])
  const orderBy = { [allowedSort.has(sortBy) ? sortBy : 'createdAt']: sortOrder }

  const where = {
    clientId: userId,
    ...(search ? {
      OR: [
        { clientName: { contains: search, mode: 'insensitive' } },
        { clientEmail: { contains: search, mode: 'insensitive' } },
        { items: { some: { service: { name: { contains: search, mode: 'insensitive' } } } } }
      ]
    } : {})
  }

  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        items: { include: { service: true, staffProfile: { include: { user: true } } } }
      }
    })
  ])
  return { data: rows.map(mapAppointmentToUi), meta: buildMeta({ page, limit, total }) }
}

export async function listUsers(query) {
  const { page, limit, skip, sortBy, sortOrder, search } = getPagination(query)
  const where = search ? {
    OR: [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } }
    ]
  } : {}
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { [['name', 'email', 'role', 'createdAt'].includes(sortBy) ? sortBy : 'createdAt']: sortOrder },
      skip,
      take: limit,
      include: userInclude
    })
  ])
  return { data: rows.map(mapUserToUi), meta: buildMeta({ page, limit, total }) }
}
