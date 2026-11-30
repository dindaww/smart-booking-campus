import api from './api'

// Dikirim sebagai multipart/form-data karena ada berkas syarat peminjaman.
export async function createBooking(payload) {
  const form = new FormData()
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      form.append(key, value)
    }
  })

  const response = await api.post('/api/v1/bookings', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data?.data
}

export async function getBookings(params = {}) {
  const response = await api.get('/api/v1/bookings', { params })
  return response.data
}

export async function getBooking(bookingId) {
  const response = await api.get(`/api/v1/bookings/${bookingId}`)
  return response.data?.data
}

export async function cancelBooking(bookingId, cancellationReason = '') {
  const response = await api.post(`/api/v1/bookings/${bookingId}/cancel`, {
    cancellation_reason: cancellationReason || undefined,
  })
  return response.data?.data
}

export function getApiErrorMessage(error, fallback) {
  const data = error?.response?.data
  const status = error?.response?.status
  const validationMessage = data?.errors
    ? Object.values(data.errors).flat()[0]
    : null
  const statusMessages = {
    401: 'Your session has expired. Please sign in again.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested record could not be found.',
    409: 'This time conflicts with another booking. Refresh the schedule and try again.',
    422: 'Some submitted details are invalid. Review the form and try again.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'The server encountered an error. Please try again shortly.',
  }

  if (!error?.response) {
    return error?.message === 'Network Error'
      ? 'Unable to reach the server. Check your connection and try again.'
      : fallback || 'An unexpected error occurred. Please try again.'
  }

  return validationMessage || data?.message || statusMessages[status] || fallback
}

// Kode error dari backend, mis. ROOM_UNAVAILABLE (409), CAPACITY_EXCEEDED (422).
export function getApiErrorCode(error) {
  return error?.response?.data?.code || ''
}
