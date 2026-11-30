import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { notificationService } from '../services/profileService'
import { isAdminUser } from '../utils/roles'

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

// Menutup dropdown saat klik di luar atau menekan Escape (aksesibilitas keyboard).
function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined

    const handlePointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onClose()
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [ref, open, onClose])
}

function Navbar({ user, onLoginClick, onLogout }) {
  const navigate = useNavigate()
  const [openMenu, setOpenMenu] = useState('') // '' | 'notifications' | 'account'
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationMessage, setNotificationMessage] = useState('')
  const notificationRef = useRef(null)
  const accountRef = useRef(null)

  const closeNotifications = useCallback(() => {
    setOpenMenu((current) => (current === 'notifications' ? '' : current))
  }, [])
  const closeAccount = useCallback(() => {
    setOpenMenu((current) => (current === 'account' ? '' : current))
  }, [])
  const closeAll = useCallback(() => setOpenMenu(''), [])

  useDismiss(notificationRef, openMenu === 'notifications', closeNotifications)
  useDismiss(accountRef, openMenu === 'account', closeAccount)

  const applyNotificationResult = useCallback((result) => {
    if (result.success) {
      setNotifications(result.notifications)
      setUnreadCount(result.unreadCount)
      setNotificationMessage('')
    } else {
      setNotificationMessage(result.message)
    }
  }, [])

  const loadNotifications = useCallback(
    () => notificationService.getNotifications().then(applyNotificationResult),
    [applyNotificationResult],
  )

  // Badge unread dimuat saat masuk & disegarkan berkala, bukan hanya saat lonceng diklik.
  const userId = user?.id
  useEffect(() => {
    if (!userId) return undefined
    let active = true
    const refresh = () => notificationService.getNotifications().then((result) => {
      if (active) applyNotificationResult(result)
    })
    refresh()
    const timer = window.setInterval(refresh, 60000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [userId, applyNotificationResult])

  const toggleNotifications = () => {
    const willOpen = openMenu !== 'notifications'
    setOpenMenu(willOpen ? 'notifications' : '')
    if (willOpen) loadNotifications()
  }

  const toggleAccount = () => {
    setOpenMenu(openMenu === 'account' ? '' : 'account')
  }

  const handleNotificationClick = async (notification) => {
    if (!notification.read_at) {
      const result = await notificationService.markAsRead(notification.id)
      if (result.success) loadNotifications()
    }
    if (notification.booking_id) {
      closeAll()
      navigate(`/bookings/${notification.booking_id}`)
    }
  }

  const handleMarkAllRead = async () => {
    const result = await notificationService.markAllAsRead()
    if (result.success) loadNotifications()
    else setNotificationMessage(result.message)
  }

  const handleLogout = () => {
    closeAll()
    onLogout()
  }

  const shownUnread = user ? unreadCount : 0

  return (
    <header className="site-header">
      <div className="nav-inner">
        <Link to="/" className="brand-lockup">
          <img src="/images/undiksha-logo.png" alt="" />
          <span>
            <strong>Smart Campus</strong>
            <small>Room Booking · Undiksha</small>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/rooms" end>
            Rooms
          </NavLink>
          <NavLink to="/about">About</NavLink>
        </nav>

        <div className="nav-actions">
          {user && (
            <div className="notification-menu" ref={notificationRef}>
              <button
                type="button"
                className="notification-trigger"
                aria-label={shownUnread > 0 ? `Notifications, ${shownUnread} unread` : 'Notifications'}
                aria-haspopup="true"
                aria-expanded={openMenu === 'notifications'}
                aria-controls="notification-panel"
                onClick={toggleNotifications}
              >
                <BellIcon />
                {shownUnread > 0 && (
                  <span className="notification-count">{shownUnread > 9 ? '9+' : shownUnread}</span>
                )}
              </button>

              {openMenu === 'notifications' && (
                <section
                  className="notification-popover"
                  id="notification-panel"
                  aria-label="Notifications"
                >
                  <div className="notification-popover-heading">
                    <strong>Notifications</strong>
                    {unreadCount > 0 && (
                      <button type="button" onClick={handleMarkAllRead}>Mark all as read</button>
                    )}
                  </div>
                  <small className="notification-hint">
                    Updates about your booking requests, such as approvals and rejections.
                  </small>
                  {notificationMessage ? (
                    <p role="status">{notificationMessage}</p>
                  ) : notifications.length === 0 ? (
                    <p>No notifications yet.</p>
                  ) : (
                    <ul className="notification-list">
                      {notifications.map((notification) => (
                        <li key={notification.id} className={notification.read_at ? '' : 'notification-unread'}>
                          <button type="button" onClick={() => handleNotificationClick(notification)}>
                            <strong>{notification.title || 'Notification'}</strong>
                            <span>{notification.body || ''}</span>
                            <small>
                              {notification.created_at ? new Date(notification.created_at).toLocaleString() : ''}
                            </small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}

          {user ? (
            <div className="account-menu" ref={accountRef}>
              <button
                type="button"
                className="account-trigger"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'account'}
                aria-controls="account-panel"
                onClick={toggleAccount}
              >
                <span className="avatar" aria-hidden="true">
                  {(user.name || '?').charAt(0).toUpperCase()}
                </span>
                <span className="account-name">{user.name}</span>
                <ChevronIcon />
              </button>

              {openMenu === 'account' && (
                <div className="account-popover" id="account-panel" role="menu" aria-label="Account menu">
                  <p>
                    {user.name}
                    <br />
                    <small>{user.email}</small>
                  </p>

                  <Link to="/bookings" role="menuitem" onClick={closeAll}>My Bookings</Link>
                  <Link to="/profile" role="menuitem" onClick={closeAll}>Profile</Link>
                  {isAdminUser(user) && (
                    <Link to="/admin" role="menuitem" onClick={closeAll}>Admin console</Link>
                  )}

                  <button type="button" role="menuitem" onClick={handleLogout}>
                    Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="button button-primary nav-login"
              onClick={() => onLoginClick()}
            >
              Login
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

export default Navbar