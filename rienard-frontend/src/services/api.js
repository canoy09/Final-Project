// Shared helper for calls that need the patient to be logged in.
import { getToken, logout } from './auth.js'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken() || ''}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  const data = await res.json().catch(() => ({}))

  if (res.status === 401) {
    // Token missing/expired: clear it and send the patient back to log in
    logout()
    window.location.assign('/login?expired=1')
    throw new ApiError(data.message || 'Please log in again.', 401)
  }
  if (!res.ok) throw new ApiError(data.message || 'Something went wrong. Please try again.', res.status)
  return data
}
