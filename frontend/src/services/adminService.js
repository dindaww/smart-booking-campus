import api from './api'

export async function getAdminSummary(params = {}) {
  const response = await api.get('/api/v1/admin/analytics/summary', { params })
  return response.data?.data
}

export async function getAdminRoomAnalytics(params = {}) {
  const response = await api.get('/api/v1/admin/analytics/rooms', { params })
  return response.data
}

export async function getAdminUsers(params = {}) {
  const response = await api.get('/api/v1/admin/users', { params })
  return response.data
}

export async function updateAdminUserStatus(userId, status) {
  const response = await api.patch(`/api/v1/admin/users/${userId}/status`, { status })
  return response.data?.data
}

export async function getAdminBookings(params = {}) {
  const response = await api.get('/api/v1/admin/bookings', { params })
  return response.data
}

export async function updateBookingStatus(bookingId, payload) {
  const response = await api.patch(`/api/v1/admin/bookings/${bookingId}/status`, payload)
  return response.data?.data
}

export async function getAdminRooms(params = {}) {
  const response = await api.get('/api/v1/admin/rooms', { params })
  return response.data
}

export async function createRoom(payload) {
  const response = await api.post('/api/v1/admin/rooms', payload)
  return response.data?.data
}

export async function updateRoom(roomId, payload) {
  const response = await api.put(`/api/v1/admin/rooms/${roomId}`, payload)
  return response.data?.data
}

export async function deleteRoom(roomId) {
  const response = await api.delete(`/api/v1/admin/rooms/${roomId}`)
  return response.data
}

export async function uploadRoomPhoto(roomId, file) {
  const form = new FormData()
  form.append('photo', file)
  const response = await api.post(`/api/v1/admin/rooms/${roomId}/photo`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data?.data
}

export async function createFacility(name) {
  const response = await api.post('/api/v1/admin/facilities', { name })
  return response.data?.data
}

export async function updateFacility(facilityId, name) {
  const response = await api.put(`/api/v1/admin/facilities/${facilityId}`, { name })
  return response.data?.data
}

export async function deleteFacility(facilityId) {
  const response = await api.delete(`/api/v1/admin/facilities/${facilityId}`)
  return response.data
}
