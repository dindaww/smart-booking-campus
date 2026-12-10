import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './authContext'
import { authService } from '../services/authService'
import { ACCOUNT_SUSPENDED_MESSAGE, getApiErrorMessage } from '../utils/apiError'

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true

    const restoreSession = async () => {
      try {
        const restoredUser = await authService.getCurrentUser()
        if (active) {
          setUser(restoredUser)
          setSessionError('')
        }
      } catch (error) {
        if (active) {
          setUser(null)
          setSessionError(getApiErrorMessage(error, 'Could not verify your session with the server.'))
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    restoreSession()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null)
      setSessionError('')
    }

    const handleAccountInactive = (event) => {
      setUser(null)
      setSessionError(event.detail?.message || ACCOUNT_SUSPENDED_MESSAGE)
    }

    window.addEventListener('auth:session-expired', handleSessionExpired)
    window.addEventListener('auth:account-inactive', handleAccountInactive)
    return () => {
      window.removeEventListener('auth:session-expired', handleSessionExpired)
      window.removeEventListener('auth:account-inactive', handleAccountInactive)
    }
  }, [])

  const login = useCallback(async (credentials) => {
    try {
      const result = await authService.login(credentials)
      setUser(result.user)
      setSessionError('')
      return { success: true, ...result }
    } catch (error) {
      return {
        success: false,
        message: getApiErrorMessage(error, 'Login gagal. Periksa email dan password.'),
      }
    }
  }, [])

  const register = useCallback(async (details) => {
    try {
      const result = await authService.register(details)
      setSessionError('')
      if (result.user) {
        setUser(result.user)
      }
      return { success: true, ...result }
    } catch (error) {
      return {
        success: false,
        message: getApiErrorMessage(error, 'Registrasi gagal. Silakan coba lagi.'),
      }
    }
  }, [])

  const forgotPassword = useCallback(async (email, captchaToken) => {
    try {
      const result = await authService.forgotPassword(email, captchaToken)
      return { success: true, ...result }
    } catch (error) {
      return {
        success: false,
        message: getApiErrorMessage(error, 'Unable to request a password reset. Please try again.'),
      }
    }
  }, [])

  const resetPassword = useCallback(async (details) => {
    try {
      const result = await authService.resetPassword(details)
      return { success: true, ...result }
    } catch (error) {
      return {
        success: false,
        message: getApiErrorMessage(error, 'Unable to reset your password. The link may have expired.'),
      }
    }
  }, [])

  const updateUser = useCallback((updates) => {
    setUser((current) => current ? { ...current, ...updates } : current)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
      setUser(null)
      setSessionError('')
      return { success: true }
    } catch (error) {
      return {
        success: false,
        message: getApiErrorMessage(error, 'Tidak dapat menghubungi server untuk logout.'),
      }
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      isLoading,
      sessionError,
      login,
      register,
      forgotPassword,
      resetPassword,
      logout,
      updateUser,
    }),
    [user, isLoading, sessionError, login, register, forgotPassword, resetPassword, logout, updateUser],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider
