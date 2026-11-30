import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { getBookings, getApiErrorMessage } from '../services/bookingService'
import { getRoomAvailability, getRooms } from '../services/roomService'
import RoomImage from '../components/RoomImage'

function toDateKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function fromDateKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(date, amount) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
}

function formatTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

function CalendarSchedule() {
  const todayKey = useMemo(() => toDateKey(new Date()), [])
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [monthDate, setMonthDate] = useState(() => fromDateKey(todayKey))
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [schedule, setSchedule] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  const [expandedRoomId, setExpandedRoomId] = useState(null)
  const [roomSchedule, setRoomSchedule] = useState(null)
  const [roomScheduleLoading, setRoomScheduleLoading] = useState(false)
  const [roomScheduleError, setRoomScheduleError] = useState('')
  const roomRequestId = useRef(0)

  const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(monthDate)
  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const gridStart = addDays(monthStart, -((monthStart.getDay() + 6) % 7))
  const calendarDays = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))

  useEffect(() => {
    if (!scheduleOpen) return undefined
    let active = true
    // Check the complete selected day automatically; do not require users to enter a time first.
    const startAt = new Date(`${selectedKey}T00:00:00+08:00`)
    const endAt = new Date(`${toDateKey(addDays(fromDateKey(selectedKey), 1))}T00:00:00+08:00`)
    const params = { start_at: startAt.toISOString(), end_at: endAt.toISOString(), per_page: 50 }
    getRooms(params)
      .then(async (result) => {
        const laterPages = await Promise.all(Array.from(
          { length: Math.max((result.meta?.last_page || 1) - 1, 0) },
          (_, index) => getRooms({ ...params, page: index + 2 }),
        ))
        if (active) setSchedule({ dateKey: selectedKey, rooms: [...(result.data || []), ...laterPages.flatMap((page) => page.data || [])] })
      })
      .catch((requestError) => {
        if (active) {
          setSchedule({
            dateKey: selectedKey,
            error: getApiErrorMessage(requestError, 'Could not check room availability.'),
          })
        }
      })
    return () => { active = false }
  }, [selectedKey, scheduleOpen, retryKey])

  const loading = !schedule || schedule.dateKey !== selectedKey
  const rows = schedule?.rooms || []
  const shiftMonth = (amount) => setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  const openDay = (key) => {
    roomRequestId.current += 1
    setSelectedKey(key)
    setMonthDate(fromDateKey(key))
    setSchedule(null)
    setExpandedRoomId(null)
    setRoomSchedule(null)
    setRoomScheduleLoading(false)
    setScheduleOpen(true)
  }

  // Fetches the selected room's actual booking intervals only after its card is expanded.
  const toggleRoomSchedule = async (room) => {
    if (expandedRoomId === room.id) {
      roomRequestId.current += 1
      setExpandedRoomId(null)
      return
    }
    const requestId = roomRequestId.current + 1
    roomRequestId.current = requestId
    setExpandedRoomId(room.id)
    setRoomSchedule(null)
    setRoomScheduleError('')
    setRoomScheduleLoading(true)
    try {
      const startAt = new Date(`${selectedKey}T00:00:00+08:00`)
      const endAt = new Date(`${toDateKey(addDays(fromDateKey(selectedKey), 1))}T00:00:00+08:00`)
      const result = await getRoomAvailability(room.id, { start_at: startAt.toISOString(), end_at: endAt.toISOString() })
      if (roomRequestId.current !== requestId) return
      setRoomSchedule(result.data)
    } catch (requestError) {
      if (roomRequestId.current === requestId) setRoomScheduleError(getApiErrorMessage(requestError, 'Could not load this room schedule.'))
    } finally {
      if (roomRequestId.current === requestId) setRoomScheduleLoading(false)
    }
  }

  return (
    <>
    <section className="cal-card compact-calendar" aria-labelledby="calendar-heading">
      <div className="cal-header">
        <div>
          <p className="eyebrow">YOUR SCHEDULE</p>
          <h2 id="calendar-heading">Calendar</h2>
        </div>
      </div>

      <div className="cal-month-row">
        <button type="button" className="cal-nav-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
        <strong aria-live="polite">{monthLabel}</strong>
        <button type="button" className="cal-nav-btn" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
      </div>

      <div className="month-grid" role="group" aria-label="Choose a date">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span className="month-weekday" key={day}>{day}</span>)}
        {calendarDays.map((day) => {
          const key = toDateKey(day)
          const classes = ['month-day']
          if (day.getMonth() !== monthDate.getMonth()) classes.push('outside-month')
          if (key === selectedKey) classes.push('is-selected')
          if (key === todayKey) classes.push('is-today')
          return (
            <button
              type="button"
              key={key}
              className={classes.join(' ')}
              aria-pressed={key === selectedKey}
              aria-label={new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(day)}
              onClick={() => openDay(key)}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>

      <button className="text-link calendar-today" type="button" onClick={() => { setMonthDate(fromDateKey(todayKey)); openDay(todayKey) }}>View today’s schedule →</button>
    </section>
    {scheduleOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setScheduleOpen(false) }}>
      <section className="daily-schedule-modal" role="dialog" aria-modal="true" aria-labelledby="daily-schedule-heading">
        <header className="section-heading"><div className="daily-heading"><button type="button" className="cal-nav-btn" aria-label="Previous date" onClick={() => openDay(toDateKey(addDays(fromDateKey(selectedKey), -1)))}>‹</button><div><p className="eyebrow">DAILY ROOM SCHEDULE</p><h2 id="daily-schedule-heading">{new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }).format(fromDateKey(selectedKey))}</h2></div><button type="button" className="cal-nav-btn" aria-label="Next date" onClick={() => openDay(toDateKey(addDays(fromDateKey(selectedKey), 1)))}>›</button></div><button type="button" className="cal-nav-btn" onClick={() => setScheduleOpen(false)} aria-label="Close schedule">×</button></header>
        {loading ? <p className="schedule-empty">Loading rooms for this date…</p> : schedule.error ? <div className="schedule-empty"><p role="alert">{schedule.error}</p><button type="button" className="button button-outline" onClick={() => { setSchedule(null); setRetryKey((key) => key + 1) }}>Try again</button></div> : rows.length === 0 ? <p className="schedule-empty">No active rooms were returned.</p> : <div className="daily-room-list">{rows.map((room) => {
          const expanded = expandedRoomId === room.id
          const busyPeriods = roomSchedule?.room_id === room.id ? roomSchedule.booked_slots || [] : []
          return <article className={`daily-room-card${expanded ? ' is-expanded' : ''}`} key={room.id}>
            <button className="daily-room-card-trigger" type="button" aria-expanded={expanded} onClick={() => toggleRoomSchedule(room)}>
              <span className="daily-room-card-info"><strong>{room.name}</strong><small>{room.building} · Capacity {room.capacity}</small></span>
              <span className={`availability-badge ${room.is_available ? 'available' : 'unavailable'}`}>{room.is_available ? 'No booking conflicts' : 'Has booking conflicts'}</span>
              <span className="room-expand-icon" aria-hidden="true">{expanded ? '−' : '+'}</span>
            </button>
            {expanded && <div className="daily-room-expanded">
              <h3>{room.name} schedule</h3>
              {roomScheduleLoading ? <p className="muted">Loading booking periods…</p> : roomScheduleError ? <p className="inline-message" role="alert">{roomScheduleError}</p> : busyPeriods.length ? <ul className="occupied-period-list">{busyPeriods.map((period, index) => <li key={`${period.start_at}-${index}`}><strong>{formatTime(period.start_at)}–{formatTime(period.end_at)}</strong><span className={`status-pill status-${period.status}`}>{period.status === 'pending' ? 'Pending' : 'Approved'}</span></li>)}</ul> : <p className="muted">No pending or approved bookings were returned for this date.</p>}
              {!roomScheduleLoading && !roomScheduleError && <p className="schedule-hint">The API provides occupied periods, but not room operating hours or verified free intervals. The frontend cannot mark remaining times as bookable yet.</p>}
            </div>}
          </article>
        })}</div>}
        <p className="schedule-hint">Select a room to load its actual booking periods. Booking conflicts are checked again when a booking is submitted.</p>
      </section>
    </div>}
    </>
  )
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
    getRooms({ per_page: 3, sort_by: 'capacity', sort_dir: 'desc' })
      .then((result) => { if (active) setRooms(result.data || []) })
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
          <p className="muted">Check which rooms are free today, then book the one that fits your activity.</p>
        </div>
        <div className="dash-greeting-actions">
          <Link className="button button-primary" to="/rooms">Find rooms <span>→</span></Link>
          <Link className="button button-outline" to="/ai-recommendation">Get AI Recommendations</Link>
        </div>
      </section>

      <div className="dashboard-workspace">
      <CalendarSchedule />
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
                  <small>{formatDate(booking.start_at)} · {formatTime(booking.start_at)}–{formatTime(booking.end_at)}</small>
                </div>
                <span className={`status-pill status-${booking.status}`}>
                  {booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1)}
                </span>
                <span className="row-arrow">→</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-panel"><p>No booking requests yet. Pick a free slot in the calendar above to get started.</p></div>
        )}
      </section>
      </div>
      </div>
    </main>
  )
}

export default Dashboard
