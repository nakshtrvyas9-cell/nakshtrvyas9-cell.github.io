import { env } from '../config/env.js'
import { DAY_NAMES } from '../config/constants.js'
import { ApiError } from './ApiError.js'

const dateTimeFormatterCache = new Map()

function getFormatter(timeZone) {
  if (!dateTimeFormatterCache.has(timeZone)) {
    dateTimeFormatterCache.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }))
  }
  return dateTimeFormatterCache.get(timeZone)
}

/** Returns local calendar components of an instant in the given IANA timezone. */
export function getLocalParts(date, timeZone = env.SALON_TIMEZONE) {
  const parts = getFormatter(timeZone).formatToParts(date)
  const map = Object.fromEntries(parts.filter(p => p.type !== 'literal').map(p => [p.type, p.value]))
  const hour = Number(map.hour) % 24
  const utcAsIfLocal = Date.UTC(
    Number(map.year), Number(map.month) - 1, Number(map.day),
    hour, Number(map.minute), Number(map.second)
  )
  const localDate = `${map.year}-${map.month}-${map.day}`
  const localTime = `${String(hour).padStart(2, '0')}:${map.minute}`
  const dayOfWeek = new Date(`${localDate}T12:00:00Z`).getUTCDay()
  return { localDate, localTime, dayOfWeek, offsetMinutes: Math.round((utcAsIfLocal - date.getTime()) / 60000) }
}

/**
 * Converts a local date ("YYYY-MM-DD") + local time ("HH:mm") in the salon timezone
 * to the corresponding UTC Date, accounting for DST transitions.
 */
export function localToUtc(localDate, localTime, timeZone = env.SALON_TIMEZONE) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate) || !/^\d{2}:\d{2}$/.test(localTime)) {
    throw ApiError.badRequest('Invalid date or time format. Expected YYYY-MM-DD and HH:mm.')
  }
  const naiveUtc = new Date(`${localDate}T${localTime}:00.000Z`)
  if (Number.isNaN(naiveUtc.getTime())) throw ApiError.badRequest('Invalid date or time value.')

  let instant = new Date(naiveUtc.getTime() - getLocalParts(naiveUtc, timeZone).offsetMinutes * 60000)
  const secondOffset = getLocalParts(instant, timeZone).offsetMinutes
  instant = new Date(naiveUtc.getTime() - secondOffset * 60000)
  return instant
}

export function parseTimeToMinutes(time) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function dayOfWeekFromDate(localDate) {
  return new Date(`${localDate}T12:00:00Z`).getUTCDay()
}

export function dayNameFromDate(localDate) {
  return DAY_NAMES[dayOfWeekFromDate(localDate)]
}

export function isWithinWorkingHours(availability, startMinutes, endMinutes) {
  if (!availability || !availability.isAvailable) return false
  const workStart = parseTimeToMinutes(availability.startTime)
  const workEnd = parseTimeToMinutes(availability.endTime)
  return startMinutes >= workStart && endMinutes <= workEnd
}

export function isOnTimeOff(timeOffRows, localDate) {
  const target = new Date(`${localDate}T00:00:00Z`).getTime()
  return timeOffRows.some(row => {
    const from = new Date(row.startDate).setUTCHours(0, 0, 0, 0)
    const to = new Date(row.endDate).setUTCHours(0, 0, 0, 0)
    return target >= from && target <= to
  })
}

export function localDateString(date) {
  return date.toISOString().slice(0, 10)
}

export function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000)
}

export function validateBookingWindow(localDate, localTime, durationMinutes = 0) {
  const day = new Date(`${localDate}T12:00:00Z`).getUTCDay()
  if (day === 0) throw ApiError.badRequest('Appointments cannot be booked on Sundays.')

  const startMinutes = parseTimeToMinutes(localTime)
  const endMinutes = startMinutes + durationMinutes
  const open = parseTimeToMinutes(`${String(env.SALON_BOOKING_OPEN_HOUR).padStart(2, '0')}:00`)
  const close = parseTimeToMinutes(`${String(env.SALON_BOOKING_CLOSE_HOUR).padStart(2, '0')}:00`)

  if (startMinutes < open || endMinutes > close) {
    throw ApiError.badRequest(
      `Appointments must be between ${minutesToTime(open)} and ${minutesToTime(close)}.`
    )
  }
}
