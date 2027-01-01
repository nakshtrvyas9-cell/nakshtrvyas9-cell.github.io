/**
 * Centralized API client for Elegance Salon backend.
 * Uses HttpOnly cookie sessions (never stores tokens in localStorage).
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
export const API_URL = `${API_BASE_URL}/api/v1`

export class ApiClientError extends Error {
    constructor(status, payload) {
        super(payload?.error?.message || `Request failed with status ${status}`)
        this.name = 'ApiClientError'
        this.status = status
        this.code = payload?.error?.code || 'API_ERROR'
        this.details = payload?.error?.details
    }
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
    let response
    try {
        response = await fetch(`${API_URL}${path}`, {
            method,
            credentials: 'include',
            headers: {
                Accept: 'application/json',
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal
        })
    } catch (err) {
        if (err?.name === 'AbortError') throw err
        throw new ApiClientError(0, {
            error: { code: 'NETWORK_ERROR', message: 'Unable to reach the server. Please check your connection.' }
        })
    }

    const payload = await response.json().catch(() => null)
    if (!response.ok) {
        throw new ApiClientError(response.status, payload)
    }
    return payload
}

export const api = {
    get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
    post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
    patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
    put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
    delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' })
}

/** Wraps legacy context methods so UI components keep receiving { success, error } results. */
export async function asResult(fn) {
    try {
        const payload = await fn()
        return { success: true, data: payload?.data, message: payload?.message }
    } catch (err) {
        return { success: false, error: err?.message || 'Something went wrong' }
    }
}
