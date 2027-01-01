export function sendSuccess(res, data = null, message = null, statusCode = 200, meta = undefined) {
  const payload = { success: true }
  if (message) payload.message = message
  if (data !== null) payload.data = data
  if (meta) payload.meta = meta
  return res.status(statusCode).json(payload)
}

export function sendCreated(res, data, message = 'Created successfully') {
  return sendSuccess(res, data, message, 201)
}

export function sendNoContent(res) {
  return res.status(204).end()
}
