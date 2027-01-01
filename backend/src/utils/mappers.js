import { DAY_NAMES } from '../config/constants.js'
import { toUiStatus, toUiStaffStatus } from './status.js'
import { getLocalParts } from './time.js'
import { env } from '../config/env.js'

export function formatPrice(minor, currency = env.SALON_CURRENCY) {
  const symbol = currency === 'USD' ? '$' : currency === 'PKR' ? 'Rs ' : `${currency} `
  const amount = Number(minor) / 100
  return `${symbol}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`
}

export function buildSchedule(availabilityRows = []) {
  const schedule = {}
  for (const day of DAY_NAMES) schedule[day] = null
  for (const row of availabilityRows) {
    if (row.isAvailable && DAY_NAMES[row.dayOfWeek]) {
      schedule[DAY_NAMES[row.dayOfWeek]] = { start: row.startTime, end: row.endTime }
    }
  }
  return schedule
}

export function mapUserToUi(user) {
  if (!user) return null
  const base = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role.toLowerCase(),
    accountRole: user.role === 'CLIENT' ? undefined : user.role.toLowerCase(),
    avatar: user.avatar || null
  }
  if (user.role === 'STAFF' && user.staffProfile) {
    return {
      ...base,
      role: user.staffProfile.jobTitle,
      jobTitle: user.staffProfile.jobTitle,
      accountRole: 'staff',
      specialties: user.staffProfile.specialties,
      rating: Number(user.staffProfile.rating),
      experience: user.staffProfile.experience || '',
      commission: Number(user.staffProfile.commissionRate),
      status: toUiStaffStatus(user.staffProfile.status),
      schedule: buildSchedule(user.staffProfile.availability),
      bio: user.staffProfile.bio || ''
    }
  }
  return base
}

export function mapStaffToUi(record) {
  // Accepts either a StaffProfile (with user + availability included) or a User (with staffProfile included).
  const profile = record.staffProfile || record
  const user = record.user || record
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: profile?.jobTitle || 'Staff',
    jobTitle: profile?.jobTitle || 'Staff',
    accountRole: 'staff',
    specialties: profile?.specialties || [],
    rating: profile ? Number(profile.rating) : 0,
    experience: profile?.experience || 'New',
    commission: profile ? Number(profile.commissionRate) : 0,
    avatar: profile?.avatar || user.avatar || null,
    bio: profile?.bio || '',
    status: toUiStaffStatus(profile?.status || 'ACTIVE'),
    schedule: buildSchedule(profile?.availability || []),
    createdAt: user.createdAt
  }
}

export function mapServiceToUi(service, includeStaff = false) {
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    description: service.description,
    price: formatPrice(service.priceMinor, service.currency),
    priceMinor: service.priceMinor,
    currency: service.currency,
    durationMinutes: service.durationMinutes,
    isActive: service.isActive,
    ...(includeStaff && service.staffServices
      ? { staff: service.staffServices.map(ss => mapStaffToUi(ss.staffProfile)) }
      : {})
  }
}

export function mapAppointmentToUi(appointment) {
  if (!appointment) return null
  const local = getLocalParts(appointment.startAt, appointment.timezone || env.SALON_TIMEZONE)
  return {
    id: appointment.id,
    name: appointment.clientName,
    email: appointment.clientEmail,
    phone: appointment.clientPhone,
    date: local.localDate,
    time: local.localTime,
    startAt: appointment.startAt,
    endAt: appointment.endAt,
    timezone: appointment.timezone,
    message: appointment.notes || '',
    totalPrice: Number(appointment.totalMinor) / 100,
    totalMinor: appointment.totalMinor,
    status: toUiStatus(appointment.status),
    dbStatus: appointment.status,
    userId: appointment.clientId,
    items: (appointment.items || []).map(item => {
      const staffUser = item.staffProfile?.user
      return {
        id: item.id,
        service: {
          id: item.service?.id,
          name: item.service?.name,
          price: formatPrice(item.priceMinor, appointment.currency),
          priceMinor: item.priceMinor,
          durationMinutes: item.service?.durationMinutes
        },
        stylist: staffUser ? {
          id: staffUser.id,
          name: staffUser.name,
          email: staffUser.email,
          phone: staffUser.phone || '',
          commission: item.staffProfile ? Number(item.staffProfile.commissionRate) : 0
        } : null,
        status: toUiStatus(item.status),
        startAt: item.startAt,
        endAt: item.endAt
      }
    }),
    createdAt: appointment.createdAt,
    updatedAt: appointment.updatedAt
  }
}

export function mapReviewToUi(review) {
  return {
    id: review.id,
    authorName: review.authorName,
    rating: review.rating,
    comment: review.comment,
    service: review.service,
    staffId: review.staffProfileId,
    appointmentId: review.appointmentId,
    isPublished: review.isPublished,
    createdAt: review.createdAt
  }
}

export function mapProductToUi(product) {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    unit: product.unit,
    unitPrice: Number(product.unitPriceMinor) / 100,
    unitPriceMinor: product.unitPriceMinor,
    quantity: product.quantity,
    max: 100,
    reorderLevel: product.reorderLevel,
    low: product.quantity <= product.reorderLevel,
    critical: product.quantity <= Math.max(1, Math.floor(product.reorderLevel / 2)),
    image: product.image,
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt
  }
}
