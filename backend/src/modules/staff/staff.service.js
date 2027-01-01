import { prisma } from '../../config/prisma.js'
import { ApiError } from '../../utils/ApiError.js'
import { hashPassword } from '../../utils/password.js'
import { mapStaffToUi, mapAppointmentToUi } from '../../utils/mappers.js'
import { getPagination, buildMeta } from '../../utils/pagination.js'

const STAFF_STATUS_MAP = { active: 'ACTIVE', inactive: 'INACTIVE', on_leave: 'ON_LEAVE' }

const staffInclude = {
  user: true,
  availability: { orderBy: { dayOfWeek: 'asc' } },
  services: { include: { service: true } }
}

const appointmentInclude = {
  items: { include: { service: true, staffProfile: { include: { user: true } } } }
}

export async function listStaff(query) {
  const { page, limit, skip, sortBy, sortOrder, search } = getPagination(query)
  const where = {
    ...(query.status ? { status: STAFF_STATUS_MAP[String(query.status).toLowerCase()] || 'ACTIVE' } : {}),
    ...(query.specialty ? { specialties: { hasSome: [query.specialty] } } : {}),
    ...(search ? {
      OR: [
        { user: { name: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { jobTitle: { contains: search, mode: 'insensitive' } }
      ]
    } : {})
  }
  const [total, rows] = await Promise.all([
    prisma.staffProfile.count({ where }),
    prisma.staffProfile.findMany({
      where,
      orderBy: { [['createdAt', 'rating', 'jobTitle'].includes(sortBy) ? sortBy : 'createdAt']: sortOrder },
      skip,
      take: limit,
      include: staffInclude
    })
  ])
  return { data: rows.map(mapStaffToUi), meta: buildMeta({ page, limit, total }) }
}

export async function getStaff(id) {
  const profile = await prisma.staffProfile.findUnique({ where: { id }, include: staffInclude })
  if (!profile) throw ApiError.notFound('Staff member not found')
  return mapStaffToUi(profile)
}

export async function getStaffProfileRecord(id) {
  const profile = await prisma.staffProfile.findUnique({ where: { id }, include: staffInclude })
  if (!profile) throw ApiError.notFound('Staff member not found')
  return profile
}

async function linkSpecialties(tx, staffProfileId, specialties) {
  if (!specialties?.length) return
  const services = await tx.service.findMany({
    where: { name: { in: specialties, mode: 'insensitive' } }
  })
  if (services.length) {
    await tx.staffService.createMany({
      data: services.map(service => ({ staffProfileId, serviceId: service.id })),
      skipDuplicates: true
    })
  }
}

export async function createStaff(data) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: data.email }, { phone: data.phone }] }
  })
  if (existing) throw ApiError.conflict('An account with this email or phone already exists.')

  const specialties = [...new Set([...(data.specialties || []), ...(data.specialtyInput || [])])]
  const passwordHash = await hashPassword(data.password)

  const profile = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash,
        role: 'STAFF',
        avatar: data.avatar || null
      }
    })
    const staffProfile = await tx.staffProfile.create({
      data: {
        id: user.id,
        userId: user.id,
        jobTitle: data.jobTitle,
        specialties,
        experience: data.experience || 'New',
        commissionRate: data.commission ?? 0,
        rating: data.rating ?? 0,
        avatar: data.avatar || null,
        status: data.status || 'ACTIVE',
        ...(data.availability?.length ? {
          availability: { create: data.availability.map(a => ({
            dayOfWeek: a.dayOfWeek,
            startTime: a.startTime,
            endTime: a.endTime,
            isAvailable: a.isAvailable
          })) }
        } : {})
      }
    })
    await linkSpecialties(tx, staffProfile.id, specialties)
    return tx.staffProfile.findUnique({ where: { id: staffProfile.id }, include: staffInclude })
  })

  return mapStaffToUi(profile)
}

export async function updateStaff(id, data) {
  const profile = await getStaffProfileRecord(id)

  if (data.email || data.phone) {
    const conflict = await prisma.user.findFirst({
      where: {
        id: { not: profile.userId },
        OR: [
          ...(data.email ? [{ email: data.email }] : []),
          ...(data.phone ? [{ phone: data.phone }] : [])
        ]
      }
    })
    if (conflict) throw ApiError.conflict('Another account already uses this email or phone.')
  }

  const { password, jobTitle, specialties, commission, rating, experience, avatar, bio, status, ...userFields } = data

  await prisma.$transaction(async (tx) => {
    if (Object.keys(userFields).length || password) {
      await tx.user.update({
        where: { id: profile.userId },
        data: {
          ...userFields,
          ...(password ? { passwordHash: await hashPassword(password) } : {})
        }
      })
    }
    await tx.staffProfile.update({
      where: { id },
      data: {
        ...(jobTitle !== undefined ? { jobTitle } : {}),
        ...(specialties !== undefined ? { specialties } : {}),
        ...(commission !== undefined ? { commissionRate: commission } : {}),
        ...(rating !== undefined ? { rating } : {}),
        ...(experience !== undefined ? { experience } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        ...(bio !== undefined ? { bio } : {}),
        ...(status !== undefined ? { status } : {})
      }
    })
    if (specialties !== undefined) {
      await tx.staffService.deleteMany({ where: { staffProfileId: id } })
      await linkSpecialties(tx, id, specialties)
    }
  })

  return getStaff(id)
}

export async function deleteStaff(id) {
  const profile = await getStaffProfileRecord(id)
  const hasBookings = await prisma.appointmentItem.count({ where: { staffProfileId: id } })
  if (hasBookings > 0) {
    // Preserve historical booking integrity by deactivating instead of deleting.
    await prisma.$transaction([
      prisma.staffProfile.update({ where: { id }, data: { status: 'INACTIVE' } }),
      prisma.user.update({ where: { id: profile.userId }, data: { isActive: false } })
    ])
    return { softDeleted: true, message: 'Staff member deactivated because of existing booking history.' }
  }
  await prisma.user.delete({ where: { id: profile.userId } })
  return { softDeleted: false, message: 'Staff member deleted.' }
}

export async function setAvailability(id, availability) {
  await getStaffProfileRecord(id)
  await prisma.$transaction(async (tx) => {
    await tx.staffAvailability.deleteMany({ where: { staffProfileId: id } })
    if (availability.length) {
      await tx.staffAvailability.createMany({
        data: availability.map(a => ({ ...a, staffProfileId: id }))
      })
    }
  })
  return getStaff(id)
}

export async function getStaffAppointments(id, query) {
  await getStaffProfileRecord(id)
  const { page, limit, skip, sortBy, sortOrder } = getPagination(query)
  const where = { items: { some: { staffProfileId: id } } }
  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: { [['startAt', 'localDate', 'status', 'createdAt'].includes(sortBy) ? sortBy : 'startAt']: sortOrder },
      skip,
      take: limit,
      include: appointmentInclude
    })
  ])
  return { data: rows.map(mapAppointmentToUi), meta: buildMeta({ page, limit, total }) }
}
