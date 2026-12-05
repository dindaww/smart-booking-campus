import api from './api'

// payload: { attendees, facilities: [nama fasilitas], start_at, end_at, activity_type }
export async function getRoomRecommendations(payload) {
  const response = await api.post('/api/v1/ai/room-recommendations', payload, { timeout: 20000 })
  return response.data?.data
}

