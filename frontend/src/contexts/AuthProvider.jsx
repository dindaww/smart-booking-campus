import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './authContext'
import { authService } from '../services/authService'

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    const restoreSession = async () => {
      const result = await authService.getCurrentUser()

      if (active) {
        setUser(result.user)
        setIsLoading(false)
      }
    }

    restoreSession()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser((currentUser) => currentUser ? null : currentUser)
    }

    window.addEventListener('auth:session-expired', handleSessionExpired)
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired)
  }, [])

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials)

    if (result.success) {
      setUser(result.user)
    }

    return result
  }, [])

  const register = useCallback(async (details) => {
    const result = await authService.register(details)
    if (result.success && result.user) setUser(result.user)
    return result
  }, [])

  const forgotPassword = useCallback(async (email, captchaToken) => {
    return authService.forgotPassword(email, captchaToken)
  }, [])

  const resetPassword = useCallback(async (details) => {
    return authService.resetPassword(details)
  }, [])

  const updateUser = useCallback((updates) => {
    setUser((current) => current ? { ...current, ...updates } : current)
  }, [])

  const logout = useCallback(async () => {
    const result = await authService.logout()

    if (result.success) {
      setUser(null)
    }

    return result
  }, [])

  const value = useMemo(
    () => ({
      user,
      isLoading,
      login,
      register,
      forgotPassword,
      resetPassword,
      logout,
      updateUser,
    }),
    [user, isLoading, login, register, forgotPassword, resetPassword, logout, updateUser],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider
