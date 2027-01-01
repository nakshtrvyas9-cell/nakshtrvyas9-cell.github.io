import { prisma } from '../../config/prisma.js'
import { APPOINTMENT_STATUS, DAY_NAMES } from '../../config/constants.js'
import { getLocalParts } from '../../utils/time.js'
import { mapAppointmentToUi, mapProductToUi } from '../../utils/mappers.js'
import { getPagination } from '../../utils/pagination.js'
import { listUsers } from '../users/users.service.js'
import { listProducts } from '../inventory/inventory.service.js'
import { listAppointments } from '../appointments/appointments.service.js'

const ACTIVE_STATUSES = [
  APPOINTMENT_STATUS.AWAITING_CONFIRMATION,
  APPOINTMENT_STATUS.CONFIRMED,
  APPOINTMENT_STATUS.CHECKED_IN,
  APPOINTMENT_STATUS.IN_PROGRESS,
  APPOINTMENT_STATUS.COMPLETED
]

export async function getDashboardStats() {
  const [totalRevenue, appointmentCount, activeStaff, lowStock, recent, todayStaffRows] = await Promise.all([
    prisma.appointment.aggregate({
      where: { status: { in: ACTIVE_STATUSES } },
      _sum: { totalMinor: true }
    }),
    prisma.appointment.count(),
    prisma.staffProfile.count({ where: { status: 'ACTIVE', user: { isActive: true } } }),
    prisma.product.count({ where: { isActive: true, quantity: { lte: 5 } } }),
    prisma.appointment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { items: { include: { service: true, staffProfile: { include: { user: true } } } } }
    }),
    prisma.staffProfile.findMany({
      where: { status: 'ACTIVE', user: { isActive: true } },
      include: { user: true, availability: true }
    })
  ])

  const todayKey = DAY_NAMES[getLocalParts(new Date()).dayOfWeek]
  const todayStaff = todayStaffRows
    .filter(profile => profile.availability.some(a => a.dayOfWeek === DAY_NAMES.indexOf(todayKey) && a.isAvailable))
    .map(profile => {
      const slot = profile.availability.find(a => a.dayOfWeek === DAY_NAMES.indexOf(todayKey) && a.isAvailable)
      return {
        id: profile.id,
        name: profile.user.name,
        role: profile.jobTitle,
        time: `${slot.startTime} - ${slot.endTime}`,
        commission: `${Number(profile.commissionRate) * 100}%`,
        online: true,
        avatar: profile.avatar || profile.user.avatar
      }
    })

  return {
    totalRevenue: (totalRevenue._sum.totalMinor || 0) / 100,
    totalRevenueMinor: totalRevenue._sum.totalMinor || 0,
    totalAppointments: appointmentCount,
    lowStockItems: lowStock,
    activeStaffCount: activeStaff,
    todayStaff,
    recentAppointments: recent.map(mapAppointmentToUi)
  }
}

export async function getRevenueReport({ from, to, groupBy = 'day' }) {
  const where = {
    status: { in: ACTIVE_STATUSES },
    ...(from || to ? {
      localDate: {
        ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
        ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {})
      }
    } : {})
  }
  const rows = await prisma.appointment.findMany({ where, select: { localDate: true, totalMinor: true, status: true } })
  const buckets = new Map()
  for (const row of rows) {
    const key = groupBy === 'month'
      ? row.localDate.toISOString().slice(0, 7)
      : row.localDate.toISOString().slice(0, 10)
    const current = buckets.get(key) || { date: key, revenue: 0, appointments: 0 }
    current.revenue += row.totalMinor / 100
    current.appointments += 1
    buckets.set(key, current)
  }
  return {
    currency: 'USD',
    totalRevenue: rows.reduce((sum, r) => sum + r.totalMinor, 0) / 100,
    groupBy,
    series: [...buckets.values()].sort((a, b) => a.date.localeCompare(b.date))
  }
}

export async function getReports() {
  const [byStatus, topServices, staffPerformance] = await Promise.all([
    prisma.appointment.groupBy({ by: ['status'], _count: { _all: true }, _sum: { totalMinor: true } }),
    prisma.appointmentItem.groupBy({
      by: ['serviceId'],
      _count: { _all: true },
      _sum: { priceMinor: true }
    }),
    prisma.staffProfile.findMany({
      include: {
        user: { select: { name: true, email: true } },
        appointmentItems: { include: { service: true } }
      }
    })
  ])

  const services = await prisma.service.findMany({ select: { id: true, name: true, category: true } })
  const serviceMap = new Map(services.map(s => [s.id, s]))

  return {
    appointmentsByStatus: byStatus.map(row => ({
      status: row.status,
      count: row._count._all,
      revenue: (row._sum.totalMinor || 0) / 100
    })),
    topServices: topServices
      .map(row => ({
        service: serviceMap.get(row.serviceId)?.name || row.serviceId,
        category: serviceMap.get(row.serviceId)?.category || '',
        bookings: row._count._all,
        revenue: (row._sum.priceMinor || 0) / 100
      }))
      .sort((a, b) => b.bookings - a.bookings),
    staffPerformance: staffPerformance.map(profile => {
      const items = profile.appointmentItems.filter(i => i.status !== APPOINTMENT_STATUS.CANCELLED)
      const gross = items.reduce((sum, i) => sum + i.priceMinor, 0) / 100
      const commission = items.reduce(
        (sum, i) => sum + (i.priceMinor / 100) * Number(i.commissionRate), 0
      )
      return {
        staffId: profile.id,
        name: profile.user.name,
        jobTitle: profile.jobTitle,
        appointments: items.length,
        grossRevenue: gross,
        commissionEarned: Number(commission.toFixed(2))
      }
    }).sort((a, b) => b.grossRevenue - a.grossRevenue)
  }
}

export async function getAdminAppointments(user, query) {
  return listAppointments({ ...user, role: 'ADMIN' }, query)
}

export async function getAdminUsers(query) {
  return listUsers(query)
}

export async function getAdminInventory(query) {
  return listProducts(query)
}

export async function getAdminDashboardAppointments(user, query) {
  return getAdminAppointments(user, query)
}
