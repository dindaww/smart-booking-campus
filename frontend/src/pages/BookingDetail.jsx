import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import RoomImage from '../components/RoomImage'
import { getRoomDetail } from '../services/roomService'
import {
  cancelBooking,
  getBooking,
  getApiErrorMessage,
} from '../services/bookingService'
import { getSafeDocumentUrl } from '../utils/documentUrl'

const MAX_TIMEOUT_DELAY = 2_147_483_647

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'long', year: 'numeric',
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

function BookingDetail() {
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [currentTime, setCurrentTime] = useState(null)

  useEffect(() => {
    const bookingStart = Date.parse(booking?.start_at)
    let timeoutId

    const refreshTime = () => {
      const now = Date.now()
      setCurrentTime(now)

      const remaining = bookingStart - now
      if (Number.isFinite(bookingStart) && remaining > 0) {
        timeoutId = window.setTimeout(refreshTime, Math.min(remaining, MAX_TIMEOUT_DELAY))
      }
    }

    timeoutId = window.setTimeout(refreshTime, 0)
    return () => window.clearTimeout(timeoutId)
  }, [booking?.start_at])

  useEffect(() => {
    let active = true
    getBooking(bookingId)
      .then((result) => {
        if (!active) return
        setBooking(result)
        if (result?.room?.id) {
          getRoomDetail(result.room.id)
            .then((roomResult) => {
              if (active) setBooking((current) => ({ ...current, room: { ...current.room, ...roomResult.data } }))
            })
            .catch(() => {})
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load this booking.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingId])

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this booking request?')) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const updated = await cancelBooking(booking.id)
      setBooking(updated)
      setMessage('Booking cancelled successfully.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not cancel this booking.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <main className="content-wrap"><p className="muted">Loading booking details...</p></main>
  }

  if (error && !booking) {
    return (
      <main className="content-wrap">
        <section className="empty-panel">
          <h1>Booking unavailable</h1>
          <p role="alert">{error}</p>
          <Link to="/bookings">Back to My Bookings</Link>
        </section>
      </main>
    )
  }

  if (!booking) {
    return (
      <main className="content-wrap">
        <section className="empty-panel">
          <h1>Booking unavailable</h1>
          <p>This booking could not be found.</p>
          <Link to="/bookings">Back to My Bookings</Link>
        </section>
      </main>
    )
  }

  const status = booking?.status || 'pending'
  const statusLabel = status.charAt(0).toUpperCase() + status.slice(1)
  const bookingStart = Date.parse(booking.start_at)
  const canCancel = ['pending', 'approved'].includes(status)
    && Number.isFinite(bookingStart)
    && currentTime !== null
    && bookingStart > currentTime

  return (
    <main className="content-wrap narrow-content">
      <Link to="/bookings" className="back-link">← Back to My Bookings</Link>

      <section className="detail-panel booking-detail-card">
        {booking.room && <RoomImage className="booking-detail-room-image" src={booking.room.image_url} category={booking.room.category} alt={booking.room.image_url ? `Room ${booking.room.name}` : ''} />}
        <div className="section-heading">
          <div>
            <p className="eyebrow">REQUEST DETAILS</p>
            <h1>{booking.public_ref || `#${booking.id}`}</h1>
          </div>
          <span className={`status-pill status-${status}`}>{statusLabel}</span>
        </div>

        <div className="detail-facts booking-facts">
          <div><small>Room</small><strong>{booking.room?.name || 'Campus room'}</strong></div>
          <div><small>Room code</small><strong>{booking.room?.code || '—'}</strong></div>
          <div><small>Booking date</small><strong>{formatDate(booking.start_at)}</strong></div>
          <div><small>Time</small><strong>{formatTime(booking.start_at)}–{formatTime(booking.end_at)}</strong></div>
          <div><small>Attendees</small><strong>{booking.attendees}</strong></div>
          <div><small>Activity</small><strong>{booking.activity || '—'}</strong></div>
          <div><small>Purpose</small><strong>{booking.purpose}</strong></div>
          <div>
            <small>Requirement document</small>
            <strong>
              {(booking.requirement_documents || []).length ? booking.requirement_documents.map((document) => {
                const previewUrl = getSafeDocumentUrl(document.preview_url)
                const downloadUrl = getSafeDocumentUrl(document.download_url)
                return (
                  <span className="document-link" key={document.id}>
                    {previewUrl ? (
                      <a className="text-link" href={previewUrl} target="_blank" rel="noopener">
                        {document.original_name || 'View document'}
                      </a>
                    ) : document.original_name || 'View document'}
                    {downloadUrl && <> · <a className="text-link" href={downloadUrl}>Download</a></>}
                  </span>
                )
              }) : '—'}
            </strong>
          </div>
          <div><small>Submitted</small><strong>{formatDate(booking.created_at)}</strong></div>
        </div>

        {booking.rejection_reason && (
          <div className="info-callout rejection-callout">
            <strong>Reason for rejection</strong><br />
            {booking.rejection_reason}
          </div>
        )}

        {message && <p className="inline-message" role="status">{message}</p>}
        {error && <p className="inline-message" role="alert">{error}</p>}

        {canCancel && (
          <button className="button button-outline" type="button" onClick={handleCancel} disabled={busy}>
            {busy ? 'Cancelling...' : 'Cancel booking request'}
          </button>
        )}

        {Array.isArray(booking.status_histories) && booking.status_histories.length > 0 && (
          <section className="section-block">
            <h2>Booking status history</h2>
            <div className="booking-list">
              {booking.status_histories.map((item, index) => (
                <article className="booking-row" key={`${item.created_at}-${index}`}>
                  <div>
                    <strong>{item.to_status?.charAt(0).toUpperCase() + item.to_status?.slice(1)}</strong>
                    <small>{item.note || 'Status updated'} · {formatDate(item.created_at)}</small>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </section>
    </main>
  )
}

export default BookingDetail
