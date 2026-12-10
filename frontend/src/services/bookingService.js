import api from './api'
export { getApiErrorCode, getApiErrorMessage } from '../utils/apiError'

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
