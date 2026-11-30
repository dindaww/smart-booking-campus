import api from './api'

function getMessage(error, fallback) {
  const data = error?.response?.data
  const validationMessage = data?.errors
    ? Object.values(data.errors).flat()[0]
    : null
  return validationMessage || data?.message || fallback
}

export const profileService = {
  async getProfile() {
    try {
      const response = await api.get('/api/v1/profile')
      return { success: true, profile: response.data?.data || null }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not load profile.') }
    }
  },
  async updateProfile(payload) {
    try {
      const response = await api.patch('/api/v1/profile', payload)
      return { success: true, profile: response.data?.data || null, message: response.data?.meta?.message }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not update profile.') }
    }
  },
  async updatePassword(payload) {
    try {
      const response = await api.put('/api/v1/profile/password', payload)
      return { success: true, message: response.data?.message || 'Password updated successfully.' }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not update password.') }
    }
  },
  async uploadPhoto(file) {
    try {
      const formData = new FormData()
      formData.append('photo', file)
      const response = await api.post('/api/v1/profile/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return { success: true, photoUrl: response.data?.data?.photo_url || null }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not upload profile photo.') }
    }
  },
  async deletePhoto() {
    try {
      await api.delete('/api/v1/profile/photo')
      return { success: true }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not remove profile photo.') }
    }
  },
}

export const notificationService = {
  async getNotifications() {
    try {
      const response = await api.get('/api/v1/notifications', { params: { per_page: 10 } })
      return { success: true, notifications: response.data?.data || [], unreadCount: response.data?.meta?.unread_count || 0 }
    } catch (error) {
      return { success: false, notifications: [], unreadCount: 0, message: getMessage(error, 'Could not load notifications.') }
    }
  },
  async markAsRead(id) {
    try {
      await api.patch(`/api/v1/notifications/${id}/read`)
      return { success: true }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not mark notification as read.') }
    }
  },
  async markAllAsRead() {
    try {
      await api.post('/api/v1/notifications/read-all')
      return { success: true }
    } catch (error) {
      return { success: false, message: getMessage(error, 'Could not mark notifications as read.') }
    }
  },
}