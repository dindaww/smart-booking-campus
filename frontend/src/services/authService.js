import api from './api'

async function getCsrfCookie() {
  await api.get('/sanctum/csrf-cookie')
}

function getMessage(error, fallback) {
  const data = error?.response?.data
  const status = error?.response?.status
  const validationMessage = data?.errors
    ? Object.values(data.errors).flat()[0]
    : null
  const statusMessages = {
    403: 'Access denied. You do not have permission to perform this action.',
    419: 'Your session could not be verified. Complete the CAPTCHA again and retry.',
    429: 'Too many requests. Please wait a moment before trying again.',
  }

  return validationMessage || statusMessages[status] || data?.message || fallback
}

function getResponseMessage(data) {
  return data?.meta?.message ?? data?.message
}

function extractUser(responseData) {
  return (
    responseData?.data?.user ||
    responseData?.user ||
    responseData?.data ||
    null
  )
}

export const authService = {
  async login(credentials) {
    try {
      await getCsrfCookie()

      const response = await api.post('/api/v1/auth/login', {
        email: credentials.email,
        password: credentials.password,
        captcha_token: credentials.captcha_token,
      })

      const user = extractUser(response.data)

      if (!user) {
        return {
          success: false,
          message: 'Login berhasil diproses, tetapi data pengguna tidak ditemukan.',
        }
      }

      return { success: true, user, message: getResponseMessage(response.data) }
    } catch (error) {
      return {
        success: false,
        message: getMessage(error, 'Login gagal. Periksa email dan password.'),
      }
    }
  },

  async register(details) {
    try {
      await getCsrfCookie()

      const response = await api.post('/api/v1/auth/register', {
        name: details.name,
        email: details.email,
        password: details.password,
        password_confirmation: details.password_confirmation,
        captcha_token: details.captcha_token,
      })

      // Backend saat ini otomatis membuat sesi setelah registrasi.
      // Akhiri sesi tersebut agar pengguna kembali ke form login.
      let logoutWarning = ''
      let sessionUser = null
      try {
        await api.post('/api/v1/auth/logout')
      } catch (logoutError) {
        if (logoutError.response?.status !== 401) {
          const session = await authService.getCurrentUser()
          sessionUser = session.user
          if (!sessionUser) logoutWarning = ' The account was created, but the session state could not be confirmed. Refresh the page before continuing.'
        }
      }

      return {
        success: true,
        user: sessionUser,
        message: `${getResponseMessage(response.data) || 'Akun berhasil dibuat. Silakan login.'}${logoutWarning}`,
      }
    } catch (error) {
      return {
        success: false,
        message: getMessage(error, 'Registrasi gagal. Silakan coba lagi.'),
      }
    }
  },

  async forgotPassword(email, captchaToken) {
    try {
      await getCsrfCookie()
      const response = await api.post('/api/v1/auth/forgot-password', {
        email: String(email || '').trim(),
        captcha_token: captchaToken,
      })

      return {
        success: true,
        message: getResponseMessage(response.data) || 'If your email is registered, a password reset link has been sent.',
      }
    } catch (error) {
      return {
        success: false,
        message: getMessage(error, 'Unable to request a password reset. Please try again.'),
      }
    }
  },

  async resetPassword(details) {
    try {
      await getCsrfCookie()
      const response = await api.post('/api/v1/auth/reset-password', {
        token: details.token,
        email: String(details.email || '').trim(),
        password: details.password,
        password_confirmation: details.password_confirmation,
      })

      return {
        success: true,
        message: getResponseMessage(response.data) || 'Your password has been reset successfully.',
      }
    } catch (error) {
      return {
        success: false,
        message: getMessage(error, 'Unable to reset your password. The link may have expired.'),
      }
    }
  },

  async getCurrentUser() {
    try {
      const response = await api.get('/api/v1/auth/me')
      const user = extractUser(response.data)

      return { success: Boolean(user), user, error: '' }
    } catch (error) {
      if (error.response?.status === 401) {
        return { success: false, user: null, error: '' }
      }

      return {
        success: false,
        user: null,
        error: getMessage(error, 'Could not verify your session with the server.'),
      }
    }
  },

  async logout() {
    try {
      await getCsrfCookie()
      await api.post('/api/v1/auth/logout')
      return { success: true }
    } catch (error) {
      return {
        success: false,
        message: getMessage(error, 'Tidak dapat menghubungi server untuk logout.'),
      }
    }
  },
}
