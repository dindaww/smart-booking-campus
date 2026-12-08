import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getBookings, getApiErrorMessage } from '../services/bookingService'

const bookingStatuses = [
  { label: 'All status', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Cancelled', value: 'cancelled' },
]

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    timeZone: 'Asia/Makassar',
  }).format(new Date(value))
}

function formatTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Makassar',
  }).format(new Date(value))
}

function BookingHistory() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [bookings, setBookings] = useState([])
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loadedQuery, setLoadedQuery] = useState('')
  const [error, setError] = useState('')
  const queryKey = `${status}:${page}`
  const loading = loadedQuery !== queryKey

  useEffect(() => {
    let active = true
    getBookings({ ...(status ? { status } : {}), page, per_page: 10 })
      .then((result) => {
        if (active) {
          setBookings(Array.isArray(result?.data) ? result.data : [])
          setMeta(result?.meta || { current_page: page, last_page: 1, total: 0 })
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load booking history.'))
      })
      .finally(() => {
        if (active) setLoadedQuery(queryKey)
      })

    return () => { active = false }
  }, [status, page, queryKey])

  return (
    <main className="content-wrap">
      <section className="page-heading">
        <div>
          <p className="eyebrow">YOUR ACTIVITY</p>
          <h1>My Bookings</h1>
          <p className="muted">View the status and details of your room booking requests.</p>
        </div>
        <label className="field compact-field">
          Filter by status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
            {bookingStatuses.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
      </section>

      <section className="history-panel">
        <div className="history-head">
          <span>Room &amp; purpose</span>
          <span>Schedule</span>
          <span>Status</span>
          <span>Details</span>
        </div>

        {loading ? (
          <div className="empty-panel"><p>Loading your bookings...</p></div>
        ) : error ? (
          <div className="empty-panel"><p role="alert">{error}</p></div>
        ) : bookings.length ? (
          bookings.map((booking) => {
            const statusLabel = booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1)
            return (
              <article className="history-row" key={booking.id}>
                <div>
                  <strong>{booking.room?.name || 'Campus room'}</strong>
                  <small>{booking.public_ref || `#${booking.id}`} · {booking.purpose}</small>
                  <small>Activity: {booking.activity || '-'}</small>
                </div>
                <div>
                  <strong>{formatDate(booking.start_at)}</strong>
                  <small>{formatTime(booking.start_at)}–{formatTime(booking.end_at)}</small>
                </div>
                <span className={`status-pill status-${booking.status}`}>
                  {statusLabel}
                </span>
                <Link className="row-detail-link" to={`/bookings/${booking.id}`}>View →</Link>
              </article>
            )
          })
        ) : (
          <div className="empty-panel"><p>No bookings match this status.</p></div>
        )}
      </section>

      {!loading && !error && meta.last_page > 1 && (
        <nav className="button-row" aria-label="Booking history pages">
          <button className="button button-outline" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
          <span className="muted" aria-live="polite">Page {meta.current_page || page} of {meta.last_page}</span>
          <button className="button button-outline" type="button" disabled={page >= meta.last_page} onClick={() => setPage((current) => current + 1)}>Next</button>
        </nav>
      )}

      <Link className="button button-outline" to="/rooms">Find Rooms</Link>
    </main>
  )
}

export default BookingHistory
