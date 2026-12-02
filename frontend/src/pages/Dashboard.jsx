import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { getBookings, getApiErrorMessage } from '../services/bookingService'
import { getRooms } from '../services/roomService'
import RoomImage from '../components/RoomImage'
import RoomAvailabilityCalendar from '../components/RoomAvailabilityCalendar'
import { formatCampusTime } from '../utils/campusTime'

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' }).format(new Date(value))
}

function Dashboard() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [rooms, setRooms] = useState([])
  const [roomsLoaded, setRoomsLoaded] = useState(false)
  const [error, setError] = useState('')

  const loadSummary = useCallback(() => {
    let active = true
    // Hitungan akurat per status memakai meta.total, bukan dihitung dari 50 data pertama.
    Promise.all([
      getBookings({ per_page: 3 }),
      getBookings({ status: 'pending', per_page: 1 }),
      getBookings({ status: 'approved', per_page: 1 }),
      getBookings({ status: 'rejected', per_page: 1 }),
    ])
      .then(([all, pending, approved, rejected]) => {
        if (!active) return
        setSummary({
          recent: Array.isArray(all?.data) ? all.data : [],
          total: all?.meta?.total ?? 0,
          pending: pending?.meta?.total ?? 0,
          approved: approved?.meta?.total ?? 0,
          rejected: rejected?.meta?.total ?? 0,
        })
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiErrorMessage(requestError, 'Could not load booking summary.'))
        }
      })
    return () => { active = false }
  }, [])

  useEffect(() => loadSummary(), [loadSummary])

  useEffect(() => {
    let active = true
    getRooms({ per_page: 100 })
      .then((result) => {
        if (active) setRooms([...(result.data || [])].sort((a, b) => b.capacity - a.capacity).slice(0, 3))
      })
      .catch(() => { /* kartu ruangan bersifat pelengkap; dashboard tetap berfungsi */ })
      .finally(() => { if (active) setRoomsLoaded(true) })
    return () => { active = false }
  }, [])

  const loading = summary === null && !error
  const recentBookings = summary?.recent || []
  const firstName = (user?.name || '').split(' ')[0]

  return (
    <main className="content-wrap dashboard-page">
      <section className="dash-greeting">
        <div>
          <p className="eyebrow">UNIVERSITAS PENDIDIKAN GANESHA</p>
          <h1>{firstName ? `Hello, ${firstName}` : 'Dashboard'}</h1>
          <p className="muted">Check which rooms are free on a date, then book the one that fits your activity.</p>
        </div>
        <div className="dash-greeting-actions">
          <Link className="button button-primary" to="/rooms">Find rooms <span>→</span></Link>
          <Link className="button button-outline" to="/ai-recommendation">Get AI Recommendations</Link>
        </div>
      </section>

      <div className="dashboard-workspace">
      <RoomAvailabilityCalendar />
      <div className="dashboard-main-column">
      <section className="section-block">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR ACTIVITY</p><h2>Booking summary</h2></div>
          <Link to="/bookings" className="text-link">View all →</Link>
        </div>
        <div className="stat-grid">
          <article className="stat-card"><span className="stat-icon">▦</span><div><small>Total bookings</small><strong>{loading ? '—' : summary?.total ?? '—'}</strong></div></article>
          <article className="stat-card"><span className="stat-icon stat-pending">◷</span><div><small>Awaiting approval</small><strong>{loading ? '—' : summary?.pending ?? '—'}</strong></div></article>
          <article className="stat-card"><span className="stat-icon stat-approved">✓</span><div><small>Approved</small><strong>{loading ? '—' : summary?.approved ?? '—'}</strong></div></article>
          <article className="stat-card"><span className="stat-icon stat-rejected">×</span><div><small>Rejected</small><strong>{loading ? '—' : summary?.rejected ?? '—'}</strong></div></article>
        </div>
        {error && <div className="inline-message" role="alert"><p>{error}</p><button type="button" className="text-link" onClick={() => { setError(''); setSummary(null); loadSummary() }}>Try again</button></div>}
      </section>

      {(rooms.length > 0 || !roomsLoaded) && (
        <section className="section-block">
          <div className="section-heading">
            <div><p className="eyebrow">CAMPUS SPACES</p><h2>Largest rooms</h2></div>
            <Link to="/rooms" className="text-link">Explore all →</Link>
          </div>
          {!roomsLoaded ? (
            <p className="muted">Loading rooms...</p>
          ) : (
            <div className="popular-grid">
              {rooms.map((room) => (
                <Link className="popular-card" to={`/rooms/${room.id}`} key={room.id}>
                  <RoomImage src={room.image_url} category={room.category} alt="" />
                  <span>{room.category?.name || 'Room'}</span>
                  <h3>{room.name}</h3>
                  <p>{room.building} · Up to {room.capacity} people</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="section-block recent-panel">
        <div className="section-heading">
          <div><p className="eyebrow">RECENT</p><h2>Recent bookings</h2></div>
          <Link to="/bookings" className="text-link">Booking history →</Link>
        </div>
        {loading ? (
          <p className="muted">Loading recent bookings...</p>
        ) : error ? (
          <div className="empty-panel"><p role="alert">Recent bookings are unavailable because the booking summary could not be loaded.</p></div>
        ) : recentBookings.length ? (
          <div className="booking-list compact">
            {recentBookings.map((booking) => (
              <Link to={`/bookings/${booking.id}`} className="booking-row" key={booking.id}>
                <div>
                  <strong>{booking.room?.name || 'Campus room'}</strong>
                  <small>{formatDate(booking.start_at)} · {formatCampusTime(booking.start_at)}–{formatCampusTime(booking.end_at)}</small>
                </div>
                <span className={`status-pill status-${booking.status}`}>
                  {booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1)}
                </span>
                <span className="row-arrow">→</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-panel"><p>No booking requests yet. Check the room availability calendar to find a free slot and get started.</p></div>
        )}
      </section>
      </div>
      </div>
    </main>
  )
}

export default Dashboard
