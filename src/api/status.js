const DB_STATUSES = new Set([
    'AWAITING_CONFIRMATION', 'CONFIRMED', 'CHECKED_IN',
    'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'
])

const UI_TO_DB = {
    'awaiting confirmation': 'AWAITING_CONFIRMATION',
    pending: 'AWAITING_CONFIRMATION',
    confirmed: 'CONFIRMED',
    'checked in': 'CHECKED_IN',
    'in progress': 'IN_PROGRESS',
    completed: 'COMPLETED',
    cancelled: 'CANCELLED',
    'no show': 'NO_SHOW'
}

export function toDbStatus(status) {
    if (!status) return undefined
    if (DB_STATUSES.has(status)) return status
    return UI_TO_DB[String(status).trim().toLowerCase()]
}
