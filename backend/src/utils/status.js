import { APPOINTMENT_STATUS } from '../config/constants.js'

export const DB_TO_UI_STATUS = Object.freeze({
  AWAITING_CONFIRMATION: 'Awaiting Confirmation',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked In',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No Show'
})

export const UI_TO_DB_STATUS = Object.freeze({
  'awaiting confirmation': APPOINTMENT_STATUS.AWAITING_CONFIRMATION,
  pending: APPOINTMENT_STATUS.AWAITING_CONFIRMATION,
  confirmed: APPOINTMENT_STATUS.CONFIRMED,
  'checked in': APPOINTMENT_STATUS.CHECKED_IN,
  'in progress': APPOINTMENT_STATUS.IN_PROGRESS,
  completed: APPOINTMENT_STATUS.COMPLETED,
  cancelled: APPOINTMENT_STATUS.CANCELLED,
  'no show': APPOINTMENT_STATUS.NO_SHOW
})

export function toUiStatus(dbStatus) {
  return DB_TO_UI_STATUS[dbStatus] || dbStatus
}

export function toDbStatus(status) {
  if (!status) return undefined
  const key = String(status).trim().toLowerCase()
  return UI_TO_DB_STATUS[key] || (DB_TO_UI_STATUS[status] ? status : undefined)
}

export function toUiStaffStatus(status) {
  return String(status || '').toLowerCase()
}
