import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getRoomAvailability, getRoomDetail } from '../services/roomService'
import PageMetadata from '../components/PageMetadata'
import RoomImage from '../components/RoomImage'
import { DEFAULT_BOOKING_POLICY } from '../utils/bookingPolicy'
import { getCampusDateKey } from '../utils/campusTime'

const openingHour = Number(DEFAULT_BOOKING_POLICY.openTime.slice(0, 2))
const closingHour = Number(DEFAULT_BOOKING_POLICY.closeTime.slice(0, 2))

function RoomDetail() {
  const { roomId } = useParams()
  const [scheduleDate, setScheduleDate] = useState(() => getCampusDateKey())
  const [room, setRoom] = useState(null)
  const [loadedRoomId, setLoadedRoomId] = useState(null)
  const [availability, setAvailability] = useState(null)
  const [availabilityDate, setAvailabilityDate] = useState('')
  const [error, setError] = useState('')
  const [availabilityError, setAvailabilityError] = useState('')
  const [currentTime, setCurrentTime] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    getRoomDetail(roomId)
      .then((result) => {
        if (active) {
          setRoom(result.data)
          setLoadedRoomId(roomId)
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.message || 'Unable to load this room.')
          setRoom(null)
          setLoadedRoomId(roomId)
        }
      })

    return () => { active = false }
  }, [roomId])

  useEffect(() => {
    if (!roomId || !scheduleDate) return undefined
    let active = true
    const startAt = `${scheduleDate}T${String(openingHour).padStart(2, '0')}:00:00+08:00`
    const endAt = `${scheduleDate}T${String(closingHour).padStart(2, '0')}:00:00+08:00`

    getRoomAvailability(roomId, { start_at: startAt, end_at: endAt })
      .then((result) => {
        if (active) {
          setAvailability(result.data)
          setAvailabilityDate(scheduleDate)
          setAvailabilityError('')
        }
      })
      .catch((err) => {
        if (active) {
          setAvailability(null)
          setAvailabilityDate(scheduleDate)
          setAvailabilityError(err.response?.data?.message || 'Unable to load room availability.')
        }
      })

    return () => { active = false }
  }, [roomId, scheduleDate])

  const timeline = useMemo(() => {
    const bookedSlots = availability?.booked_slots || []
    return Array.from(
    { length: closingHour - openingHour },
    (_, index) => {
      const hour = openingHour + index
      const start = `${String(hour).padStart(2, '0')}:00`
      const end = `${String(hour + 1).padStart(2, '0')}:00`
      const slotStart = new Date(`${scheduleDate}T${start}:00+08:00`)
      const slotEnd = new Date(`${scheduleDate}T${end}:00+08:00`)
      const booking = bookedSlots.find((slot) => (
        new Date(slot.start_at) < slotEnd && new Date(slot.end_at) > slotStart
      ))
      const isPast = slotStart.getTime() <= currentTime
      return { hour, start, end, booking, isPast }
    },
    )
  }, [availability, scheduleDate, currentTime])

  if (loadedRoomId !== roomId) {
    return <main className="content-wrap"><section className="empty-panel"><h1>Loading room...</h1><p className="muted">Fetching room details from the database.</p></section></main>
  }

  if (error || !room) {
    return (
      <main className="content-wrap">
        <section className="empty-panel">
          <h1>Room not found</h1>
          <p className="muted">{error || 'This room is not available.'}</p>
          <Link className="text-link" to="/rooms">Back to room list</Link>
        </section>
      </main>
    )
  }

  const isActive = room.status === 'active'
  const roomFacilities = (room.facilities || []).map((facility) => facility.name).filter(Boolean)
  const seoDescription = [
    `View ${room.name} in ${room.building}. Capacity: ${room.capacity} people.`,
    roomFacilities.length ? `Facilities: ${roomFacilities.join(', ')}.` : '',
    room.description || '',
  ].filter(Boolean).join(' ')

  return (
    <main className="content-wrap">
      <PageMetadata
        title={`${room.name} | Room Details | Smart Campus`}
        description={seoDescription}
        image={room.image_url || undefined}
      />
      <Link to="/rooms" className="back-link">← Back to room list</Link>

      <section className="detail-heading">
        <div>
          <p className="eyebrow">{room.code} · {room.category?.name || 'Room'}</p>
          <h1>{room.name}</h1>
          <p className="muted">⌖ {room.building} · {room.floor}</p>
        </div>
        <span className={`status-pill ${isActive ? 'status-available' : 'status-unavailable'}`}>
          {isActive ? 'Active' : 'Inactive'}
        </span>
      </section>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="gallery-main">
            <RoomImage src={room.image_url} category={room.category} alt={room.image_url ? `Room ${room.name}` : ''} />
            <span className="gallery-count">{room.image_url ? 'Room photo' : 'Room illustration'}</span>
          </div>

          <section className="detail-panel">
            <p className="eyebrow">ABOUT THIS ROOM</p>
            <h2>Room information</h2>
            <p>{room.description || 'No room description has been added yet.'}</p>
            <div className="detail-facts">
              <div><small>Capacity</small><strong>{room.capacity} people</strong></div>
              <div><small>Location</small><strong>{room.building}, {room.floor}</strong></div>
              <div><small>Room code</small><strong>{room.code}</strong></div>
            </div>
          </section>

          <section className="detail-panel">
            <p className="eyebrow">FACILITIES</p>
            {room.facilities?.length ? (
              <div className="facility-tags large">
                {room.facilities.map((facility) => <span key={facility.id}>✓ {facility.name}</span>)}
              </div>
            ) : <p className="muted">No facilities listed for this room.</p>}
          </section>
        </div>

        <aside className="schedule-panel">
          <div className="schedule-title">
            <div><p className="eyebrow">AVAILABILITY</p><h2>Room schedule</h2></div>
            <input aria-label="Choose a schedule date" type="date" value={scheduleDate} onChange={(event) => setScheduleDate(event.target.value)} />
          </div>

          <div className="schedule-legend">
            <span><i className="legend-free" /> Available</span>
            <span><i className="legend-hold" /> Pending / On hold</span>
            <span><i className="legend-booked" /> Approved</span>
          </div>

          {availabilityDate !== scheduleDate ? (
            <div className="schedule-empty">Loading availability...</div>
          ) : availabilityError ? (
            <div className="schedule-empty">{availabilityError}</div>
          ) : !isActive ? (
            <div className="schedule-empty">This room is currently inactive and cannot be booked.</div>
          ) : (
            <div className="timeline">
              {timeline.map(({ hour, start, end, booking, isPast }) => {
                const statusClass = booking?.status === 'pending' ? 'pending' : 'approved'
                return (
                  <div className="timeline-row" key={hour}>
                    <time>{start}</time>
                    {booking ? (
                      <div className={`timeline-slot slot-${statusClass}`}>
                        <strong>{booking.status === 'pending' ? 'On hold · Pending' : 'Booked · Approved'}</strong>
                        <small>{new Date(booking.start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: DEFAULT_BOOKING_POLICY.timezone })}–{new Date(booking.end_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: DEFAULT_BOOKING_POLICY.timezone })}</small>
                      </div>
                    ) : isPast ? (
                      <div className="timeline-slot slot-past" aria-disabled="true"><span>Past</span></div>
                    ) : (
                      <Link
                        className="timeline-slot slot-free"
                        to={`/booking/new/${room.id}`}
                        state={{ slot: { date: scheduleDate, start, end } }}
                        aria-label={`Select slot ${start} to ${end}`}
                      ><span>Select slot</span></Link>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <p className="schedule-hint">Availability is retrieved from current pending and approved bookings. The final booking request is validated again by the server.</p>
          <Link
            className={`button button-primary button-wide${!isActive ? ' button-disabled' : ''}`}
            to={isActive ? `/booking/new/${room.id}` : '#'}
            onClick={(event) => { if (!isActive) event.preventDefault() }}
            aria-disabled={!isActive}
          >Request a booking <span>→</span></Link>
        </aside>
      </div>
    </main>
  )
}

export default RoomDetail
