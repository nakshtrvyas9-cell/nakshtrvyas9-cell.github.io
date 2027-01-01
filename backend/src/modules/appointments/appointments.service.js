import { prisma } from '../../config/prisma.js'
import { env } from '../../config/env.js'
import {
  ACTIVE_APPOINTMENT_STATUSES,
  BLOCKING_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS
} from '../../config/constants.js'
import { ApiError } from '../../utils/ApiError.js'
import { mapAppointmentToUi, mapStaffToUi } from '../../utils/mappers.js'
import { buildMeta } from '../../utils/pagination.js'
import { toDbStatus } from '../../utils/status.js'
import {
  localToUtc, addMinutes, getLocalParts, parseTimeToMinutes,
  minutesToTime, dayOfWeekFromDate, isWithinWorkingHours, isOnTimeOff,
  validateBookingWindow
} from '../../utils/time.js'

const appointmentInclude = {
  items: {
    include: {
      service: true,
      staffProfile: { include: { user: true, availability: true } }
    }
  },
  client: true
}

const staffPoolInclude = {
  user: true,
  availability: true,
  timeOff: true,
  services: true
}

export function isExclusionViolation(err) {
  return err?.code === '23P01' ||
    /appointment_item_no_overlap|exclusion constraint/i.test(err?.message || '')
}

function isRetryableConflict(err) {
  return ['P2034', '40001', '40P01'].includes(err?.code)
}

async function withBookingTransaction(fn) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await prisma.$transaction(fn, { timeout: 20000 })
    } catch (err) {
      if (isRetryableConflict(err) && attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 25 * (attempt + 1)))
        continue
      }
      throw err
    }
  }
}

function normalizeServiceRefs(body) {
  if (body.services?.length) return body.services.map(s => typeof s === 'string' ? { id: s } : s)
  if (body.serviceNames?.length) return body.serviceNames.map(name => ({ name }))
  return (body.selectedService || []).map(s => ({ name: s.name }))
}

async function resolveServices(tx, refs) {
  const whereOr = refs.flatMap(ref => [
    ...(ref.id ? [{ id: ref.id }] : []),
    ...(ref.name ? [{ name: { equals: ref.name, mode: 'insensitive' } }] : [])
  ])
  const services = await tx.service.findMany({ where: { OR: whereOr, isActive: true } })
  const resolved = refs.map(ref => {
    const match = services.find(s =>
      (ref.id && s.id === ref.id) ||
      (ref.name && s.name.toLowerCase() === ref.name.toLowerCase())
    )
    if (!match) throw ApiError.badRequest(`Service "${ref.name || ref.id}" not found or inactive.`)
    return match
  })
  return resolved
}

function matchesSpecialty(profile, service) {
  if (profile.services?.some(ss => ss.serviceId === service.id)) return true
  const target = service.name.toLowerCase()
  return (profile.specialties || []).some(raw => {
    const spec = String(raw).toLowerCase()
    return spec === target || spec.startsWith(target) || target.startsWith(spec) ||
      spec.includes(target) || target.includes(spec)
  })
}

async function findCandidateStaff(tx, {
  service, slotStart, slotEnd, startMinutes, endMinutes, localDate, dayOfWeek,
  excludeIds = new Set(), preferredStaffId = null
}) {
  const profiles = await tx.staffProfile.findMany({
    where: {
      status: 'ACTIVE',
      user: { isActive: true },
      availability: { some: { dayOfWeek, isAvailable: true } },
      ...(preferredStaffId ? { id: preferredStaffId } : {})
    },
    include: {
      ...staffPoolInclude,
      appointmentItems: {
        where: {
          status: { in: BLOCKING_APPOINTMENT_STATUSES },
          startAt: { lt: slotEnd },
          endAt: { gt: slotStart }
        },
        select: { id: true }
      }
    }
  })

  const eligible = profiles.filter(profile => {
    if (excludeIds.has(profile.id)) return false
    if (!matchesSpecialty(profile, service)) return false
    const availability = profile.availability.find(a => a.dayOfWeek === dayOfWeek && a.isAvailable)
    if (!isWithinWorkingHours(availability, startMinutes, endMinutes)) return false
    if (isOnTimeOff(profile.timeOff, localDate)) return false
    if (profile.appointmentItems.length > 0) return false
    return true
  })

  // Prioritize preferred stylist, then highest rated, then least busy overall.
  eligible.sort((a, b) => {
    if (preferredStaffId) return Number(b.id === preferredStaffId) - Number(a.id === preferredStaffId)
    return Number(b.rating) - Number(a.rating)
  })
  return eligible
}

async function assignServices(tx, { services, date, time, preferredStaffId }) {
  validateBookingWindow(date, time, services.reduce((sum, s) => sum + s.durationMinutes, 0))
  const dayOfWeek = dayOfWeekFromDate(date)
  const initialStart = localToUtc(date, time)
  const assignments = []
  const assignedStaffIds = new Set()
  let cursor = initialStart

  for (const service of services) {
    const slotStart = cursor
    const slotEnd = addMinutes(slotStart, service.durationMinutes)
    const startMinutes = parseTimeToMinutes(time) + Math.round((slotStart - initialStart) / 60000)
    const endMinutes = startMinutes + service.durationMinutes
    const candidates = await findCandidateStaff(tx, {
      service, slotStart, slotEnd, startMinutes, endMinutes, localDate: date, dayOfWeek,
      excludeIds: assignedStaffIds,
      preferredStaffId: assignments.length === 0 ? preferredStaffId : null
    })
    if (!candidates.length) {
      throw ApiError.conflict(
        `No stylist is available for "${service.name}" at ${date} ${minutesToTime(startMinutes)}. Please choose another time.`
      )
    }
    const chosen = candidates[0]
    assignedStaffIds.add(chosen.id)
    assignments.push({ service, staffProfile: chosen, startAt: slotStart, endAt: slotEnd })
    cursor = slotEnd
  }
  return { initialStart, endAt: cursor, assignments }
}

export async function createAppointment(data, user = null) {
  const refs = normalizeServiceRefs(data)
  const phone = data.phoneNumber || data.phone
  const notes = data.message || data.notes || null

  try {
    return await withBookingTransaction(async (tx) => {
      // Serialize booking attempts for the same local date to avoid race conditions
      // before the exclusion constraint is evaluated.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:${data.date}`}))`

      const services = await resolveServices(tx, refs)
      const { initialStart, endAt, assignments } = await assignServices(tx, {
        services,
        date: data.date,
        time: data.time,
        preferredStaffId: data.preferredStaffId
      })
      const totalMinor = assignments.reduce((sum, a) => sum + a.service.priceMinor, 0)

      const appointment = await tx.appointment.create({
        data: {
          clientId: user?.role === 'CLIENT' ? user.id : null,
          clientName: data.name,
          clientEmail: data.email,
          clientPhone: phone,
          localDate: new Date(`${data.date}T00:00:00.000Z`),
          localStartTime: data.time,
          timezone: env.SALON_TIMEZONE,
          startAt: initialStart,
          endAt,
          status: APPOINTMENT_STATUS.AWAITING_CONFIRMATION,
          totalMinor,
          currency: env.SALON_CURRENCY,
          notes,
          items: {
            create: assignments.map(a => ({
              serviceId: a.service.id,
              staffProfileId: a.staffProfile.id,
              priceMinor: a.service.priceMinor,
              commissionRate: a.staffProfile.commissionRate,
              startAt: a.startAt,
              endAt: a.endAt,
              status: APPOINTMENT_STATUS.AWAITING_CONFIRMATION
            }))
          }
        },
        include: appointmentInclude
      })
      return mapAppointmentToUi(appointment)
    })
  } catch (err) {
    if (isExclusionViolation(err)) {
      throw ApiError.conflict('The selected stylist was just booked for this time. Please choose another slot.')
    }
    throw err
  }
}

export async function getAvailability(query) {
  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      ...(query.serviceId ? { id: query.serviceId } : { name: { equals: query.serviceName, mode: 'insensitive' } })
    }
  })
  if (!service) throw ApiError.notFound('Service not found')

  const dayOfWeek = dayOfWeekFromDate(query.date)
  const open = parseTimeToMinutes(`${String(env.SALON_BOOKING_OPEN_HOUR).padStart(2, '0')}:00`)
  const close = parseTimeToMinutes(`${String(env.SALON_BOOKING_CLOSE_HOUR).padStart(2, '0')}:00`)

  if (query.time) {
    const start = localToUtc(query.date, query.time)
    const end = addMinutes(start, service.durationMinutes)
    validateBookingWindow(query.date, query.time, service.durationMinutes)
    const staff = await findCandidateStaff(prisma, {
      service, slotStart: start, slotEnd: end,
      startMinutes: parseTimeToMinutes(query.time),
      endMinutes: parseTimeToMinutes(query.time) + service.durationMinutes,
      localDate: query.date, dayOfWeek
    })
    return {
      date: query.date,
      time: query.time,
      service: { id: service.id, name: service.name, durationMinutes: service.durationMinutes },
      staff: staff.map(mapStaffToUi)
    }
  }

  const slots = []
  for (let minutes = open; minutes + service.durationMinutes <= close; minutes += 30) {
    const time = minutesToTime(minutes)
    const endMinutes = minutes + service.durationMinutes
    const start = localToUtc(query.date, time)
    const end = addMinutes(start, service.durationMinutes)
    const staff = await findCandidateStaff(prisma, {
      service, slotStart: start, slotEnd: end,
      startMinutes: minutes, endMinutes: endMinutes,
      localDate: query.date, dayOfWeek
    })
    slots.push({ time, available: staff.length > 0, staffCount: staff.length, staff: staff.map(mapStaffToUi) })
  }
  return {
    date: query.date,
    service: { id: service.id, name: service.name, durationMinutes: service.durationMinutes },
    slots
  }
}

function buildScopedWhere(user, query) {
  const where = {}
  if (user.role === 'CLIENT') {
    where.OR = [{ clientId: user.id }, { clientEmail: { equals: user.email, mode: 'insensitive' } }]
  } else if (user.role === 'STAFF' && user.staffProfile) {
    where.items = { some: { staffProfileId: user.staffProfile.id } }
  }

  if (query.status) {
    const dbStatus = toDbStatus(query.status)
    if (dbStatus) where.status = dbStatus
  }
  if (query.date) where.localDate = new Date(`${query.date}T00:00:00.000Z`)
  if (query.dateFrom || query.dateTo) {
    where.localDate = {
      ...(query.dateFrom ? { gte: new Date(`${query.dateFrom}T00:00:00.000Z`) } : {}),
      ...(query.dateTo ? { lte: new Date(`${query.dateTo}T00:00:00.000Z`) } : {})
    }
  }
  if (query.staffId && user.role === 'ADMIN') {
    where.items = { some: { staffProfileId: query.staffId } }
  }
  if (query.search) {
    const searchWhere = {
      OR: [
        { clientName: { contains: query.search, mode: 'insensitive' } },
        { clientEmail: { contains: query.search, mode: 'insensitive' } },
        { clientPhone: { contains: query.search, mode: 'insensitive' } }
      ]
    }
    where.AND = [searchWhere]
  }
  return where
}

export async function listAppointments(user, query) {
  const page = query.page ?? 1
  const limit = query.limit ?? 20
  const skip = (page - 1) * limit
  const where = buildScopedWhere(user, query)
  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: { [query.sortBy || 'startAt']: query.sortOrder || 'desc' },
      skip,
      take: limit,
      include: appointmentInclude
    })
  ])
  return { data: rows.map(mapAppointmentToUi), meta: buildMeta({ page, limit, total }) }
}

export async function getAppointment(id, user) {
  const appointment = await prisma.appointment.findUnique({ where: { id }, include: appointmentInclude })
  if (!appointment) throw ApiError.notFound('Appointment not found')
  assertCanAccess(appointment, user)
  return mapAppointmentToUi(appointment)
}

function assertCanAccess(appointment, user) {
  if (user.role === 'ADMIN') return
  if (user.role === 'CLIENT') {
    const isOwner = appointment.clientId === user.id ||
      appointment.clientEmail.toLowerCase() === user.email.toLowerCase()
    if (!isOwner) throw ApiError.forbidden('You can only access your own appointments.')
    return
  }
  if (user.role === 'STAFF') {
    const isAssigned = appointment.items.some(item => item.staffProfileId === user.staffProfile?.id)
    if (!isAssigned) throw ApiError.forbidden('You can only access appointments assigned to you.')
  }
}

async function getRawAppointment(id) {
  const appointment = await prisma.appointment.findUnique({ where: { id }, include: appointmentInclude })
  if (!appointment) throw ApiError.notFound('Appointment not found')
  return appointment
}

export async function updateAppointment(id, data, user) {
  const existing = await getRawAppointment(id)
  assertCanAccess(existing, user)

  // Non-admin staff may only update the status of appointments assigned to them.
  if (user.role === 'STAFF' && Object.keys(data).some(k => k !== 'status')) {
    throw ApiError.forbidden('Staff may only update appointment status.')
  }

  try {
    return await withBookingTransaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:${existing.localDate.toISOString().slice(0, 10)}`}))`

      const updates = {}
      if (data.status) {
        updates.status = data.status
        await tx.appointmentItem.updateMany({
          where: { appointmentId: id },
          data: { status: data.status }
        })
      }
      if (data.notes !== undefined) updates.notes = data.notes
      if (data.clientName) updates.clientName = data.clientName
      if (data.clientEmail) updates.clientEmail = data.clientEmail
      if (data.clientPhone) updates.clientPhone = data.clientPhone

      if (data.date || data.time || data.items) {
        const date = data.date || getLocalParts(existing.startAt, existing.timezone).localDate
        const time = data.time || getLocalParts(existing.startAt, existing.timezone).localTime
        const baseStart = localToUtc(date, time)

        let itemSpecs
        if (data.items) {
          const services = await resolveServices(tx, data.items.map(i => ({ id: i.serviceId })))
          itemSpecs = services.map((service, idx) => ({
            service,
            preferredStaffId: data.items[idx]?.staffProfileId || null
          }))
        } else {
          itemSpecs = existing.items
            .sort((a, b) => a.startAt - b.startAt)
            .map(item => ({ service: item.service, preferredStaffId: item.staffProfileId }))
        }

        const totalMinutes = itemSpecs.reduce((sum, spec) => sum + spec.service.durationMinutes, 0)
        validateBookingWindow(date, time, totalMinutes)
        const dayOfWeek = dayOfWeekFromDate(date)
        const assignments = []
        const usedStaff = new Set()
        let cursor = baseStart

        let cumulative = parseTimeToMinutes(time)
        for (const spec of itemSpecs) {
          const slotStart = cursor
          const slotEnd = addMinutes(slotStart, spec.service.durationMinutes)
          const startMinutes = cumulative
          const endMinutes = cumulative + spec.service.durationMinutes
          cumulative = endMinutes
          const candidates = await findCandidateStaff(tx, {
            service: spec.service, slotStart, slotEnd, startMinutes, endMinutes,
            localDate: date, dayOfWeek,
            excludeIds: usedStaff, preferredStaffId: spec.preferredStaffId
          })
          if (!candidates.length) {
            throw ApiError.conflict(`No stylist available for "${spec.service.name}" at the requested slot.`)
          }
          const chosen = candidates[0]
          usedStaff.add(chosen.id)
          assignments.push({ service: spec.service, staffProfile: chosen, startAt: slotStart, endAt: slotEnd })
          cursor = slotEnd
        }

        updates.localDate = new Date(`${date}T00:00:00.000Z`)
        updates.localStartTime = time
        updates.startAt = baseStart
        updates.endAt = cursor
        updates.totalMinor = assignments.reduce((sum, a) => sum + a.service.priceMinor, 0)

        await tx.appointmentItem.deleteMany({ where: { appointmentId: id } })
        await tx.appointmentItem.createMany({
          data: assignments.map(a => ({
            appointmentId: id,
            serviceId: a.service.id,
            staffProfileId: a.staffProfile.id,
            priceMinor: a.service.priceMinor,
            commissionRate: a.staffProfile.commissionRate,
            startAt: a.startAt,
            endAt: a.endAt,
            status: data.status || existing.status
          }))
        })
      }

      const updated = await tx.appointment.update({
        where: { id },
        data: updates,
        include: appointmentInclude
      })
      return mapAppointmentToUi(updated)
    })
  } catch (err) {
    if (isExclusionViolation(err)) {
      throw ApiError.conflict('The requested slot conflicts with an existing booking.')
    }
    throw err
  }
}

export async function cancelAppointment(id, data, user) {
  const existing = await getRawAppointment(id)
  assertCanAccess(existing, user)
  if (existing.status === APPOINTMENT_STATUS.CANCELLED) {
    throw ApiError.badRequest('Appointment is already cancelled.')
  }
  const updated = await prisma.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id },
      data: { status: APPOINTMENT_STATUS.CANCELLED, cancellationNote: data.reason || null }
    })
    await tx.appointmentItem.updateMany({
      where: { appointmentId: id },
      data: { status: APPOINTMENT_STATUS.CANCELLED }
    })
    return tx.appointment.findUnique({ where: { id }, include: appointmentInclude })
  })
  return mapAppointmentToUi(updated)
}

export async function rescheduleAppointment(id, data, user) {
  const items = data.preferredStaffId ? await existingItemsForStaff(id, data.preferredStaffId) : undefined
  return updateAppointment(id, {
    date: data.date,
    time: data.time,
    ...(items ? { items } : {})
  }, user)
}

// Helper used to carry existing service IDs when a preferred stylist is provided on reschedule.
async function existingItemsForStaff(id, preferredStaffId) {
  const items = await prisma.appointmentItem.findMany({ where: { appointmentId: id }, orderBy: { startAt: 'asc' } })
  return items.map((item, idx) => ({
    serviceId: item.serviceId,
    staffProfileId: idx === 0 ? preferredStaffId : item.staffProfileId
  }))
}

export async function deleteAppointment(id, user) {
  const existing = await getRawAppointment(id)
  assertCanAccess(existing, user)
  await prisma.appointment.delete({ where: { id } })
  return { message: 'Appointment deleted.' }
}

export async function getAppointmentsForStaffId(staffProfileId) {
  const rows = await prisma.appointment.findMany({
    where: { items: { some: { staffProfileId } } },
    include: appointmentInclude,
    orderBy: { startAt: 'asc' }
  })
  return rows.map(mapAppointmentToUi)
}
