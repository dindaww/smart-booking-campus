import api from './api'

async function getCsrfCookie() {
  await api.get('/sanctum/csrf-cookie')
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
    await getCsrfCookie()

    const response = await api.post('/api/v1/auth/login', {
      email: credentials.email,
      password: credentials.password,
      captcha_token: credentials.captcha_token,
    })

    const user = extractUser(response.data)

    if (!user) {
      throw new Error('Login berhasil diproses, tetapi data pengguna tidak ditemukan.')
    }

    return { user, message: getResponseMessage(response.data) }
  },

  async register(details) {
    await getCsrfCookie()

    const response = await api.post('/api/v1/auth/register', {
      name: details.name,
      email: details.email,
      password: details.password,
      password_confirmation: details.password_confirmation,
      captcha_token: details.captcha_token,
    })

    // Registrasi membuat sesi otomatis; tutup sesi agar pengguna kembali ke form login.
    let logoutWarning = ''
    let sessionUser = null
    try {
      await api.post('/api/v1/auth/logout')
    } catch (logoutError) {
      if (logoutError.response?.status !== 401) {
        try {
          sessionUser = await authService.getCurrentUser()
          if (!sessionUser) {
            logoutWarning = ' The account was created, but the session state could not be confirmed. Refresh the page before continuing.'
          }
        } catch {
          logoutWarning = ' The account was created, but the session state could not be confirmed. Refresh the page before continuing.'
        }
      }
    }

    return {
      user: sessionUser,
      message: `${getResponseMessage(response.data) || 'Akun berhasil dibuat. Silakan login.'}${logoutWarning}`,
    }
  },

  async forgotPassword(email, captchaToken) {
    await getCsrfCookie()
    const response = await api.post('/api/v1/auth/forgot-password', {
      email: String(email || '').trim(),
      captcha_token: captchaToken,
    })

    return {
      message: getResponseMessage(response.data) || 'If your email is registered, a password reset link has been sent.',
    }
  },

  async resetPassword(details) {
    await getCsrfCookie()
    const response = await api.post('/api/v1/auth/reset-password', {
      token: details.token,
      email: String(details.email || '').trim(),
      password: details.password,
      password_confirmation: details.password_confirmation,
    })

    return {
      message: getResponseMessage(response.data) || 'Your password has been reset successfully.',
    }
  },

  async getCurrentUser() {
    try {
      const response = await api.get('/api/v1/auth/me')
      return extractUser(response.data)
    } catch (error) {
      if (error.response?.status === 401) {
        return null
      }

      throw error
    }
  },

  async logout() {
    await getCsrfCookie()
    try {
      await api.post('/api/v1/auth/logout')
    } catch (error) {
      if (error.response?.status !== 401) {
        throw error
      }
    }
  },
}
