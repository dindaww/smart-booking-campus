import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import RoomImage from '../components/RoomImage'
import useBookingPolicy from '../hooks/useBookingPolicy'
import { getCampusDateKey, timeToMinutes, zonedDateTimeToIso } from '../utils/campusTime'
import { getRoomDetail } from '../services/roomService'
import {
  createBooking,
  getBooking,
  getApiErrorCode,
  getApiErrorMessage,
} from '../services/bookingService'

const MAX_FILE_BYTES = 5 * 1024 * 1024 // sama dengan batas backend (5 MB)
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const ACTIVITY_OPTIONS = [
  'Lecture / class',
  'Seminar / workshop',
  'Meeting',
  'Student organization event',
  'Exam / practicum',
  'Other',
]

function formatDate(value) {
  if (!value) return 'Not selected'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  }).format(new Date(value))
}

function formatTime(value) {
  if (!value) return '--:--'
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Makassar',
  }).format(new Date(value))
}

function BookingConfirmation({ booking, loading, error }) {
  if (loading) {
    return <main className="content-wrap narrow-content"><section className="empty-panel"><p>Loading booking confirmation…</p></section></main>
  }

  if (error) {
    return <main className="content-wrap narrow-content"><section className="empty-panel"><h1>Booking confirmation unavailable</h1><p role="alert">{error}</p><Link className="button button-primary" to="/bookings">My bookings</Link></section></main>
  }
  if (!booking) {
    return (
      <main className="content-wrap narrow-content">
        <section className="empty-panel">
          <h1>Booking confirmation unavailable</h1>
          <p className="muted">Open your booking history to find the saved request.</p>
          <Link className="button button-primary" to="/bookings">My bookings</Link>
        </section>
      </main>
    )
  }

  return (
    <main className="content-wrap narrow-content">
      <section className="confirmation-card">
        <div className="confirmation-icon">✓</div>
        <p className="eyebrow">BOOKING SUBMITTED</p>
        <h1>Your request has been submitted</h1>
        <p className="muted">
          Your booking is saved. An administrator will review the request.
        </p>
        <div className="confirmation-summary">
          <div>
            <small>Booking reference</small>
            <strong>{booking.public_ref || `#${booking.id}`}</strong>
          </div>
          <div>
            <small>Room</small>
            <strong>{booking.room?.name || booking.room_name || 'Campus room'}</strong>
          </div>
          <div>
            <small>Activity</small>
            <strong>{booking.activity || '—'}</strong>
          </div>
          <div>
            <small>Schedule</small>
            <strong>{formatDate(booking.start_at)} · {formatTime(booking.start_at)}–{formatTime(booking.end_at)}</strong>
          </div>
          <div>
            <small>Status</small>
            <span className={`status-pill status-${booking.status || 'pending'}`}>{booking.status ? booking.status.charAt(0).toUpperCase() + booking.status.slice(1) : 'Pending'}</span>
          </div>
        </div>
        <div className="info-callout">
          Your requested time is held while the administrator reviews your booking.
        </div>
        <div className="button-row">
          <Link className="button button-outline" to="/bookings">View my bookings</Link>
          <Link className="button button-primary" to="/rooms">Find another room</Link>
        </div>
      </section>
    </main>
  )
}

function MissingRoom() {
  return (
    <main className="content-wrap">
      <section className="empty-panel">
        <h1>Room not found</h1>
        <Link to="/rooms">Back to room list</Link>
      </section>
    </main>
  )
}

// Popup saat jam yang dipilih bentrok dengan booking lain (respon 409 dari backend).
function ConflictDialog({ message, roomId, onClose }) {
  const closeRef = useRef(null)

  useEffect(() => {
    closeRef.current?.focus()
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="conflict-title" aria-describedby="conflict-body">
        <div className="modal-icon" aria-hidden="true">!</div>
        <h2 id="conflict-title">This time slot is already in use</h2>
        <p id="conflict-body">
          {message || 'The room is already booked or pending approval for the selected time.'} Please choose a different time or check the room schedule for free hours.
        </p>
        <div className="modal-actions">
          <Link className="button button-outline" to={`/rooms/${roomId}`}>View room schedule</Link>
          <button type="button" className="button button-primary" ref={closeRef} onClick={onClose}>
            Choose another time
          </button>
        </div>
      </div>
    </div>
  )
}

function BookingFlow({ confirmation = false }) {
  const { roomId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { timezone, openTime: OPEN_TIME, closeTime: CLOSE_TIME, minDurationMinutes, maxDurationMinutes, error: policyError } = useBookingPolicy()
  const [room, setRoom] = useState(location.state?.room || null)
  const [loadingRoom, setLoadingRoom] = useState(!location.state?.room && !confirmation)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [conflictMessage, setConflictMessage] = useState('')
  const [attendees, setAttendees] = useState(location.state?.attendees ? String(location.state.attendees) : '')
  const [fileName, setFileName] = useState('')
  const [fileError, setFileError] = useState('')
  const [confirmationBooking, setConfirmationBooking] = useState(location.state?.booking || null)
  const [confirmationLoadedId, setConfirmationLoadedId] = useState('')
  const [confirmationError, setConfirmationError] = useState('')
  const bookingId = new URLSearchParams(location.search).get('bookingId')

  useEffect(() => {
    if (!confirmation || confirmationBooking || !bookingId) return undefined
    let active = true
    getBooking(bookingId)
      .then((result) => { if (active) { setConfirmationBooking(result); setConfirmationError('') } })
      .catch((requestError) => {
        if (active) {
          setConfirmationError(getApiErrorMessage(
            requestError,
            'Could not load this saved booking. You can find it in your booking history.',
          ))
        }
      })
      .finally(() => { if (active) setConfirmationLoadedId(bookingId) })
    return () => { active = false }
  }, [confirmation, confirmationBooking, bookingId])
  const confirmationLoading = Boolean(confirmation && bookingId && !confirmationBooking && confirmationLoadedId !== bookingId)

  useEffect(() => {
    if (confirmation || !roomId || room) return
    let active = true

    getRoomDetail(roomId)
      .then((result) => {
        if (active) setRoom(result?.data || result?.room || result)
      })
      .catch(() => {
        if (active) setRoom(null)
      })
      .finally(() => {
        if (active) setLoadingRoom(false)
      })

    return () => { active = false }
  }, [confirmation, roomId, room])

  if (confirmation) {
    return <BookingConfirmation booking={confirmationBooking} loading={confirmationLoading} error={confirmationError} />
  }

  if (loadingRoom) {
    return <main className="content-wrap"><p className="muted">Loading room details...</p></main>
  }

  if (!room) return <MissingRoom />

  const roomName = room.name || room.room_name || 'Selected room'
  const roomCode = room.code || room.room_code || ''
  const roomCapacity = Number(room.capacity || 1)
  const roomImage = room.image_url || room.photo_url || room.image || ''
  const attendeesNumber = Number(attendees)
  const overCapacity = attendees !== '' && attendeesNumber > roomCapacity

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    setFileError('')
    setFileName(file ? file.name : '')

    if (!file) return
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setFileError('Only PDF, JPG, PNG, or WebP files are accepted.')
    } else if (file.size > MAX_FILE_BYTES) {
      setFileError('The file is larger than 5 MB. Please choose a smaller file.')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const formData = new FormData(event.currentTarget)
    const date = formData.get('date')
    const startTime = formData.get('start')
    const endTime = formData.get('end')
    // Jam yang diisi pengguna adalah jam kampus, bukan jam browser.
    const startAt = new Date(zonedDateTimeToIso(date, startTime, timezone))
    const endAt = new Date(zonedDateTimeToIso(date, endTime, timezone))
    const activity = String(formData.get('activity') || '')
    const purpose = String(formData.get('purpose') || '').trim()
    const file = formData.get('requirement_file')

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      setError('End time must be later than start time.')
      return
    }
    if (startTime < OPEN_TIME || endTime > CLOSE_TIME) {
      setError(`Bookings must be between ${OPEN_TIME} and ${CLOSE_TIME}.`)
      return
    }
    const durationMinutes = timeToMinutes(endTime) - timeToMinutes(startTime)
    if (durationMinutes < minDurationMinutes || durationMinutes > maxDurationMinutes) {
      setError(`Booking duration must be between ${minDurationMinutes} and ${maxDurationMinutes} minutes.`)
      return
    }
    if (startAt <= new Date()) {
      setError('The booking schedule must be in the future.')
      return
    }
    if (overCapacity || attendeesNumber < 1) {
      setError(`Number of people must be between 1 and ${roomCapacity}.`)
      return
    }
    if (fileError || !(file instanceof File) || file.size === 0) {
      setFileError(fileError || 'Please attach your requirement document.')
      return
    }

    setSubmitting(true)
    try {
      const savedBooking = await createBooking({
        room_id: Number(room.id || roomId),
        start_at: startAt.toISOString(),
        end_at: endAt.toISOString(),
        attendees: attendeesNumber,
        activity,
        purpose,
        requirement_file: file,
      })

      navigate(`/booking/confirmation?bookingId=${encodeURIComponent(savedBooking.id)}`, {
        replace: false,
        state: { booking: savedBooking },
      })
    } catch (requestError) {
      const code = getApiErrorCode(requestError)
      const message = getApiErrorMessage(
        requestError,
        'Booking could not be submitted. Please try again.',
      )

      if (code === 'ROOM_UNAVAILABLE' || requestError?.response?.status === 409) {
        setConflictMessage(message)
      } else {
        setError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="content-wrap narrow-content">
      <Link to={`/rooms/${room.id || roomId}`} className="back-link">
        ← Back to room details
      </Link>

      <div className="section-heading booking-page-heading">
        <div>
          <p className="eyebrow">BOOKING REQUEST</p>
          <h1>Enter activity details</h1>
          <p className="muted">This information will be included with your booking request.</p>
        </div>
        <span className="step-label">STEP 1 OF 1</span>
      </div>

      {policyError && <p className="inline-message" role="alert">{policyError}</p>}

      <form onSubmit={handleSubmit} className="booking-form">
        <section className="form-section">
          <div className="selected-room">
            <RoomImage className="selected-room-image" src={roomImage} category={room.category} alt={roomImage ? `Room ${roomName}` : ''} />
            <div>
              <small>SELECTED ROOM</small>
              <strong>{roomName}</strong>
              <span>{roomCode ? `${roomCode} · ` : ''}Capacity {roomCapacity} people</span>
            </div>
          </div>
        </section>

        <section className="form-section">
          <h2>Requester information</h2>
          <div className="form-grid">
            <label className="field">
              Requester name
              <input required name="name" defaultValue={user?.name || ''} placeholder="Full name" />
            </label>
            <label className="field">
              Campus account email
              <input name="identity" type="email" value={user?.email || ''} readOnly />
            </label>
          </div>
        </section>

        <section className="form-section">
          <h2>Schedule and requirements</h2>
          <div className="form-grid">
            <label className="field">
              Date
              <input required type="date" name="date" min={getCampusDateKey()} defaultValue={location.state?.slot?.date || ''} />
            </label>
            <label className="field">
              Number of people
              <input
                required
                type="number"
                name="attendees"
                min="1"
                inputMode="numeric"
                value={attendees}
                onChange={(event) => setAttendees(event.target.value)}
                placeholder={`Max. ${roomCapacity} people`}
                aria-invalid={overCapacity}
                aria-describedby="attendees-hint"
              />
              <small id="attendees-hint" className={overCapacity ? 'field-error' : 'field-hint'} role={overCapacity ? 'alert' : undefined}>
                {overCapacity
                  ? `This room holds up to ${roomCapacity} people. Please enter ${roomCapacity} or fewer.`
                  : `Room capacity: ${roomCapacity} people`}
              </small>
            </label>
            <label className="field">
              Start time
              <input required type="time" name="start" min={OPEN_TIME} max={CLOSE_TIME} defaultValue={location.state?.slot?.start || ''} />
            </label>
            <label className="field">
              End time
              <input required type="time" name="end" min={OPEN_TIME} max={CLOSE_TIME} defaultValue={location.state?.slot?.end || ''} />
              <small className="field-hint">Rooms can be booked between {OPEN_TIME} and {CLOSE_TIME}.</small>
            </label>
            <label className="field full-field">
              Activity
              <select required name="activity" defaultValue="">
                <option value="" disabled>Select the type of activity</option>
                {ACTIVITY_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label className="field full-field">
              Booking purpose
              <textarea required name="purpose" rows="3" minLength="5" maxLength="1000" placeholder="Describe your planned activity" />
            </label>
          </div>
        </section>

        <section className="form-section">
          <h2>Requirement document</h2>
          <div className="form-grid">
            <label className="field full-field file-field">
              Upload your borrowing requirement (permission letter or proposal)
              <input
                required
                type="file"
                name="requirement_file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                aria-invalid={Boolean(fileError)}
                aria-describedby="file-hint"
              />
              <small id="file-hint" className={fileError ? 'field-error' : 'field-hint'} role={fileError ? 'alert' : undefined}>
                {fileError || (fileName ? `Selected: ${fileName}` : 'PDF, JPG, PNG, or WebP · maximum 5 MB')}
              </small>
            </label>
          </div>
        </section>

        {error && <p className="inline-message" role="alert">{error}</p>}
        <div className="form-actions">
          <p>Your request will be saved and sent for administrator review.</p>
          <button className="button button-primary" type="submit" disabled={submitting || overCapacity || Boolean(fileError)}>
            {submitting ? 'Submitting...' : 'Submit booking'} <span>→</span>
          </button>
        </div>
      </form>

      {conflictMessage && (
        <ConflictDialog
          message={conflictMessage}
          roomId={room.id || roomId}
          onClose={() => setConflictMessage('')}
        />
      )}
    </main>
  )
}

export default BookingFlow
