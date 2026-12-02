import { useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import AuthContext from './contexts/authContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import AuthModal from './components/AuthModal'
import PageMetadata from './components/PageMetadata'
import { isAdminUser } from './utils/roles'
import { getRouteMetadata } from './seo/metadata'

import LandingPage from './pages/LandingPage'
import AboutPage from './pages/AboutPage'
import Dashboard from './pages/Dashboard'
import RoomList from './pages/RoomList'
import RoomDetail from './pages/RoomDetail'
import BookingFlow from './pages/BookingFlow'
import BookingHistory from './pages/BookingHistory'
import BookingDetail from './pages/BookingDetail'
import Profile from './pages/Profile'
import AIRecommendation from './pages/AIRecommendation'

import AdminLayout from './layouts/AdminLayout'
import AdminUsers from './pages/adminpages/AdminUsers'
import AdminAnalytics from './pages/adminpages/AdminAnalytics'
import {
  AdminDashboard,
  BookingManagement,
  FacilityManagement,
  RoomEditor,
  RoomManagement,
} from './pages/adminpages/AdminPages'

// Melindungi halaman yang hanya boleh dibuka setelah login.
function RequireAuth({ onRequireLogin }) {
  const location = useLocation()

  useEffect(() => {
    const returnTo = `${location.pathname}${location.search}${location.hash}`
    onRequireLogin(returnTo)
  }, [location.pathname, location.search, location.hash, onRequireLogin])

  return null
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()

  const { user, isLoading, sessionError, login, register, forgotPassword, resetPassword, logout } = useContext(AuthContext)

  const [authOpen, setAuthOpen] = useState(() =>
    ['/login', '/register', '/reset-password'].includes(location.pathname),
  )

  const [authMode, setAuthMode] = useState(() =>
    location.pathname === '/register' ? 'register' : location.pathname === '/reset-password' ? 'reset' : 'login',
  )

  // Menyimpan halaman tujuan setelah pengguna berhasil login.
  const [pendingPath, setPendingPath] = useState('')

  const isAdminRoute = location.pathname.startsWith('/admin')
  const isAdmin = isAdminUser(user)
  const showUserChrome = !isLoading && !isAdminRoute && !isAdmin

  const openLogin = useCallback((returnTo = '') => {
    // Tombol Login memanggil handler ini dengan event klik; hanya string yang valid sebagai tujuan.
    if (typeof returnTo === 'string' && returnTo) {
      setPendingPath(returnTo)
    }

    setAuthMode('login')
    setAuthOpen(true)
  }, [])

  const closeAuth = useCallback(() => {
    setAuthOpen(false)

    if (
      location.pathname === '/login' ||
      location.pathname === '/register' ||
      location.pathname === '/reset-password' ||
      pendingPath
    ) {
      setPendingPath('')
      navigate('/', { replace: true })
    }
  }, [location.pathname, navigate, pendingPath])

  const handleAuthenticated = useCallback(
    (authenticatedUser) => {
      setAuthOpen(false)

      if (isAdminUser(authenticatedUser)) {
        setPendingPath('')
        navigate('/admin', { replace: true })
        return
      }

      // Kembali ke halaman yang diminta sebelum login.
      if (pendingPath) {
        const destination = pendingPath
        setPendingPath('')
        navigate(destination, { replace: true })
        return
      }

      navigate('/dashboard', { replace: true })
    },
    [navigate, pendingPath],
  )

  const handleLogout = useCallback(async () => {
    const result = await logout()

    if (result.success) {
      setPendingPath('')
      navigate('/', { replace: true })
    }
  }, [logout, navigate])

  // Blocks admins from entering user routes after session restore or direct URL navigation.
  const userPage = (element) => {
    if (isLoading) {
      return (
        <main className="content-wrap">
          <p className="muted">Checking your session...</p>
        </main>
      )
    }
    return isAdmin ? <Navigate to="/admin" replace /> : element
  }

  // Keeps private user routes behind login while preserving the admin/user split.
  const protect = (element) => {
    const allowedPage = userPage(element)
    if (isLoading || isAdmin) return allowedPage
    return user ? element : <RequireAuth onRequireLogin={openLogin} />
  }

  return (
    <div className="app-shell">
      <PageMetadata {...getRouteMetadata(location.pathname)} />
      {sessionError && !isLoading && (
        <main className="content-wrap">
          <p className="inline-message" role="alert">{sessionError}</p>
        </main>
      )}
      {showUserChrome && (
        <Navbar
          user={user}
          onLoginClick={openLogin}
          onLogout={handleLogout}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={userPage(<LandingPage onLoginClick={openLogin} />)}
        />

        <Route
          path="/login"
          element={userPage(<LandingPage onLoginClick={openLogin} />)}
        />

        <Route
          path="/register"
          element={userPage(<LandingPage onLoginClick={openLogin} />)}
        />

        <Route
          path="/reset-password"
          element={userPage(<LandingPage onLoginClick={openLogin} />)}
        />

        <Route path="/about" element={userPage(<AboutPage />)} />

        <Route path="/rooms" element={userPage(<RoomList />)} />
        <Route path="/rooms/:roomId" element={userPage(<RoomDetail />)} />

        <Route path="/dashboard" element={protect(<Dashboard />)} />

        {/* Booking hanya bisa dibuka setelah login */}
        <Route
          path="/booking/new/:roomId"
          element={protect(<BookingFlow />)}
        />

        {/* Konfirmasi booking juga dilindungi */}
        <Route
          path="/booking/confirmation"
          element={protect(<BookingFlow confirmation />)}
        />

        <Route
          path="/bookings"
          element={protect(<BookingHistory />)}
        />
        <Route
          path="/bookings/:bookingId"
          element={protect(<BookingDetail />)}
        />

        <Route path="/profile" element={protect(<Profile />)} />

        <Route
          path="/ai-recommendation"
          element={protect(<AIRecommendation />)}
        />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="rooms" element={<RoomManagement />} />
          <Route path="rooms/new" element={<RoomEditor />} />
          <Route path="rooms/:roomId/edit" element={<RoomEditor />} />
          <Route path="facilities" element={<FacilityManagement />} />
          <Route path="bookings" element={<BookingManagement />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="analytics" element={<AdminAnalytics />} />
        </Route>

        <Route
          path="*"
          element={
            isAdmin ? <Navigate to="/admin" replace /> : <main className="content-wrap">
              <section className="empty-panel">
                <p className="eyebrow">404</p>
                <h1>Page not found</h1>
                <p className="muted">
                  This page could not be found.
                </p>
                <a className="button button-primary" href="/">
                  Return home
                </a>
              </section>
            </main>
          }
        />
      </Routes>

      {showUserChrome && <Footer />}

      {authOpen && !isAdminRoute && !isAdmin && !isLoading && (
        <AuthModal
          key={authMode}
          initialMode={authMode}
          onClose={closeAuth}
          onEmailLogin={login}
          onRegister={register}
          onForgotPassword={forgotPassword}
          onResetPassword={resetPassword}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </div>
  )
}

export default App
