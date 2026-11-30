import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { isAdminUser } from '../utils/roles'

const adminNavigationItems = [
  { to: '/admin', label: 'Dashboard', end: true, icon: '▦' },
  { to: '/admin/rooms', label: 'Room Management', icon: '⌂' },
  { to: '/admin/facilities', label: 'Facility Management', icon: '◇' },
  { to: '/admin/bookings', label: 'Booking Management', icon: '▤' },
  { to: '/admin/users', label: 'User Management', icon: '♙' },
  { to: '/admin/analytics', label: 'Analytics', icon: '▥' },
]

function AdminNavigation() {
  return (
    <nav>
      {adminNavigationItems.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end}>
          <span>{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function AdminLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')

  const handleLogout = async () => {
    const result = await logout()
    if (result.success) navigate('/', { replace: true })
    else setLogoutError(result.message || 'Could not end the administrator session.')
  }

  if (isLoading) {
    return <main className="content-wrap"><p className="muted">Checking your session...</p></main>
  }

  // Guard di frontend hanya untuk UX; keamanan sebenarnya tetap di middleware role:admin pada backend.
  if (!isAdminUser(user)) {
    return (
      <main className="content-wrap">
        <section className="empty-panel">
          <p className="eyebrow">ADMIN</p>
          <h1>Administrator access only</h1>
          <p className="muted">
            {user
              ? 'Your account does not have permission to open the admin console.'
              : 'Please log in with an administrator account to continue.'}
          </p>
          <a className="button button-primary" href={user ? '/dashboard' : '/login'}>
            {user ? 'Back to dashboard' : 'Log in'}
          </a>
        </section>
      </main>
    )
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <img src="/images/undiksha-logo.png" alt="" />
          <span>
            <strong>Smart Campus</strong>
            <small>ADMIN CONSOLE</small>
          </span>
        </div>
        <p className="admin-nav-label">WORKSPACE</p>
        <AdminNavigation />
        <div className="admin-sidebar-foot">
          <span className="preview-dot" />
          {user.name}
          <br />
          <small>{user.email}</small>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <strong>Administrator</strong>
            <small>Room Booking Management</small>
          </div>
          <div className="admin-topbar-actions">
            <a className="button button-outline" href="/">← View application</a>
            <button className="button button-outline" type="button" onClick={handleLogout}>Log out</button>
          </div>
        </header>
        {logoutError && <p className="inline-message admin-inline" role="alert">{logoutError}</p>}
        <Outlet />
      </div>
    </div>
  )
}

export default AdminLayout
