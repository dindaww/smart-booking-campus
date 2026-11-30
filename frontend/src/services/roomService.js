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
