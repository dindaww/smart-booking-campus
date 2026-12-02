import api from './api'

export const getRooms = async (params = {}) => {
  const response = await api.get('/api/v1/rooms', { params })
  return response.data
}

export const getRoomDetail = async (roomId) => {
  const response = await api.get(`/api/v1/rooms/${roomId}`)
  return response.data
}

export const getRoomAvailability = async (roomId, params) => {
  const response = await api.get(`/api/v1/rooms/${roomId}/availability`, {
    params,
  })
  return response.data
}

export const getRoomCategories = async () => {
  const response = await api.get('/api/v1/room-categories')
  return response.data
}

export const getFacilities = async () => {
  const response = await api.get('/api/v1/facilities', { timeout: 10000 })
  return response.data
}

// Jadwal semua ruangan aktif untuk rentang tanggal kampus (YYYY-MM-DD, maksimal 93 hari).
// Satu permintaan sudah memuat ruangan, jam operasional, dan booking pending/approved tanpa data pribadi.
export const getRoomSchedule = async ({ from, to }) => {
  const response = await api.get('/api/v1/rooms/schedule', { params: { from, to } })
  return response.data
}

export const getBookingPolicy = async () => {
  const response = await api.get('/api/v1/booking-policy')
  return response.data
}
