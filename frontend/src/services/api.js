import axios from 'axios'

const api = axios.create({
  baseURL: '',
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config
    const status = error.response?.status
    const code = error.response?.data?.code
    const isCsrfCookieRequest = request?.url?.includes('/sanctum/csrf-cookie')

    if (status === 403 && code === 'ACCOUNT_INACTIVE' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:account-inactive', {
        detail: error.response?.data,
      }))
    }

    if (status === 419 && request && !request._csrfRetry && !isCsrfCookieRequest) {
      request._csrfRetry = true

      const isCaptchaAuthRequest = /^\/api\/v1\/auth\/(login|register|forgot-password)(?:\?|$)/.test(request.url || '')
      if (isCaptchaAuthRequest) {
        try {
          await api.get('/sanctum/csrf-cookie')
        } catch {
          // Preserve the original 419 response; the auth form still resets its CAPTCHA.
        }
        return Promise.reject(error)
      }

      await api.get('/sanctum/csrf-cookie')
      return api.request(request)
    }

    const isAuthSubmission = /\/api\/v1\/auth\/(login|register|forgot-password|reset-password)/.test(request?.url || '')
    if (status === 401 && !isAuthSubmission && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth:session-expired'))
    }

    return Promise.reject(error)
  },
)

export default api
