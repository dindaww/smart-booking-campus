import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRoomSchedule } from '../services/roomService'
import { getApiErrorMessage } from '../services/bookingService'
import {
  addDaysToDateKey,
  formatCampusTime,
  formatDuration,
  getCampusDateKey,
  getWeekdayIndex,
  minutesToTime,
} from '../utils/campusTime'
import { buildRoomDay } from '../utils/roomSchedule'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOUR_HEIGHT = 44 // px per jam pada timeline

// Tanggal "kunci" (YYYY-MM-DD) <-> objek Date lokal pada tengah hari, hanya untuk label & grid bulan.
const keyToDate = (key) => new Date(`${key}T12:00:00`)
const weekStartOf = (key) => addDaysToDateKey(key, -getWeekdayIndex(key))

function monthGrid(monthKey) {
  const first = `${monthKey.slice(0, 7)}-01`
  const start = weekStartOf(first)
  return Array.from({ length: 42 }, (_, index) => addDaysToDateKey(start, index))
}

function Timeline({ day, timeZone }) {
  const { open, close, busy } = day
  const firstHour = Math.floor(open / 60)
  const lastHour = Math.ceil(close / 60)
  const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index)
  const offset = (minutes) => ((minutes - firstHour * 60) / 60) * HOUR_HEIGHT

  return (
    <div className="availability-timeline" style={{ height: (lastHour - firstHour) * HOUR_HEIGHT + 8 }}>
      {hours.map((hour) => (
        <div className="timeline-hour" key={hour} style={{ top: offset(hour * 60) }}>
          <span>{minutesToTime(hour * 60)}</span>
        </div>
      ))}
      <div className="timeline-lane">
        {busy.map((item, index) => {
          const pending = item.status === 'pending'
          const top = offset(item.clippedStart)
          const height = Math.max(offset(item.clippedEnd) - top - 3, 30)
          return (
            <div
              key={`${item.startAt}-${index}`}
              className={`timeline-card ${pending ? 'is-pending' : 'is-approved'}`}
              style={{ top, height }}
            >
              <strong>{pending ? 'On hold' : 'Booked'}</strong>
              <span className="timeline-card-time">◷ {formatCampusTime(item.startAt, timeZone)} – {formatCampusTime(item.endAt, timeZone)}</span>
              <em className={`status-pill status-${item.status}`}>{pending ? 'Pending' : 'Approved'}</em>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RoomCard({ room, day, timeZone, expanded, onToggle }) {
  const badge = day.state === 'free'
    ? { className: 'available', text: 'Free all day' }
    : day.state === 'full'
      ? { className: 'unavailable', text: 'Fully booked' }
      : { className: 'partial', text: `${formatDuration(day.freeMinutes)} free` }

  return (
    <article className={`daily-room-card${expanded ? ' is-expanded' : ''}`}>
      <button className="daily-room-card-trigger" type="button" aria-expanded={expanded} onClick={onToggle}>
        <span className="daily-room-card-info">
          <strong>{room.name}</strong>
          <small>{room.building} · {room.floor} · Capacity {room.capacity}</small>
        </span>
        <span className={`availability-badge ${badge.className}`}>{badge.text}</span>
        <span className="room-expand-icon" aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>

      {expanded && (
        <div className="daily-room-expanded">
          <h3>Booked times · {room.name}</h3>
          {day.busy.length === 0 && <p className="muted">No bookings on this date. The room is free from {minutesToTime(day.open)} to {minutesToTime(day.close)}.</p>}
          <Timeline day={day} timeZone={timeZone} />
          {day.free.length > 0 && (
            <p className="free-summary">
              <strong>Free:</strong> {day.free.map((slot) => `${minutesToTime(slot.start)}–${minutesToTime(slot.end)}`).join(' · ')}
            </p>
          )}
          <Link className="button button-primary button-wide" to={`/rooms/${room.id}`}>View room &amp; book <span>→</span></Link>
        </div>
      )}
    </article>
  )
}

function RoomAvailabilityCalendar() {
  const todayKey = useMemo(() => getCampusDateKey(), [])
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [monthKey, setMonthKey] = useState(todayKey)
  const [open, setOpen] = useState(false)
  const [expandedRoomId, setExpandedRoomId] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  // Satu permintaan memuat satu minggu penuh, jadi pindah hari dalam minggu yang sama tidak memanggil API lagi.
  const [week, setWeek] = useState(null)

  const weekStart = weekStartOf(selectedKey)
  const weekDays = Array.from({ length: 7 }, (_, index) => addDaysToDateKey(weekStart, index))

  useEffect(() => {
    if (!open) return undefined
    let active = true
    getRoomSchedule({ from: weekStart, to: addDaysToDateKey(weekStart, 6) })
      .then((response) => { if (active) setWeek({ weekStart, data: response.data }) })
      .catch((error) => { if (active) setWeek({ weekStart, error: getApiErrorMessage(error, 'Could not check room availability.') }) })
    return () => { active = false }
  }, [open, weekStart, retryKey])

  const closeModal = useCallback(() => {
    setOpen(false)
    setExpandedRoomId(null)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => { if (event.key === 'Escape') closeModal() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, closeModal])

  const openDay = useCallback((key) => {
    setSelectedKey(key)
    setMonthKey(key)
    setOpen(true)
  }, [])

  const loaded = week?.weekStart === weekStart ? week : null
  const timeZone = loaded?.data?.timezone
  const hours = loaded?.data?.operating_hours
  const rooms = loaded?.data?.rooms
  const days = useMemo(() => {
    if (!rooms || !hours) return null
    return new Map(rooms.map((room) => [room.id, buildRoomDay({
      bookings: room.bookings,
      dateKey: selectedKey,
      timeZone,
      openTime: hours.open_time,
      closeTime: hours.close_time,
    })]))
  }, [rooms, hours, timeZone, selectedKey])

  const shiftMonth = (amount) => {
    const [year, month] = monthKey.split('-').map(Number)
    const next = new Date(Date.UTC(year, month - 1 + amount, 1)).toISOString().slice(0, 10)
    setMonthKey(next)
  }

  const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(keyToDate(monthKey))
  const selectedLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }).format(keyToDate(selectedKey))
  const freeCount = days ? [...days.values()].filter((day) => day.state !== 'full').length : 0

  return (
    <>
      <section className="cal-card compact-calendar" aria-labelledby="calendar-heading">
        <div className="cal-header">
          <div>
            <p className="eyebrow">ROOM AVAILABILITY</p>
            <h2 id="calendar-heading">Which rooms are free?</h2>
          </div>
        </div>
        <p className="muted cal-help">Pick a date, then choose a room to see its booked hours.</p>

        <div className="cal-month-row">
          <button type="button" className="cal-nav-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
          <strong aria-live="polite">{monthLabel}</strong>
          <button type="button" className="cal-nav-btn" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
        </div>

        <div className="month-grid" role="group" aria-label="Choose a date">
          {WEEKDAYS.map((day) => <span className="month-weekday" key={day}>{day}</span>)}
          {monthGrid(monthKey).map((key) => {
            const classes = ['month-day']
            if (key.slice(0, 7) !== monthKey.slice(0, 7)) classes.push('outside-month')
            if (key === selectedKey) classes.push('is-selected')
            if (key === todayKey) classes.push('is-today')
            return (
              <button
                type="button"
                key={key}
                className={classes.join(' ')}
                aria-pressed={key === selectedKey}
                aria-label={new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(keyToDate(key))}
                onClick={() => openDay(key)}
              >
                {Number(key.slice(8))}
              </button>
            )
          })}
        </div>

        <button className="text-link calendar-today" type="button" onClick={() => openDay(todayKey)}>See today’s free rooms →</button>
      </section>

      {open && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal() }}>
          <section className="daily-schedule-modal" role="dialog" aria-modal="true" aria-labelledby="daily-schedule-heading">
            <header className="section-heading">
              <div className="daily-heading">
                <button type="button" className="cal-nav-btn" aria-label="Previous date" onClick={() => openDay(addDaysToDateKey(selectedKey, -1))}>‹</button>
                <div>
                  <p className="eyebrow">{selectedKey === todayKey ? 'TODAY' : 'ROOM AVAILABILITY'}</p>
                  <h2 id="daily-schedule-heading">{selectedLabel}</h2>
                </div>
                <button type="button" className="cal-nav-btn" aria-label="Next date" onClick={() => openDay(addDaysToDateKey(selectedKey, 1))}>›</button>
              </div>
              <button type="button" className="cal-nav-btn" onClick={closeModal} aria-label="Close">×</button>
            </header>

            <div className="week-strip" role="group" aria-label="Days of this week">
              {weekDays.map((key, index) => (
                <button
                  type="button"
                  key={key}
                  className={`week-day${key === selectedKey ? ' is-selected' : ''}${key === todayKey ? ' is-today' : ''}`}
                  aria-pressed={key === selectedKey}
                  aria-label={new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(keyToDate(key))}
                  onClick={() => openDay(key)}
                >
                  <small>{WEEKDAYS[index]}</small>
                  <span>{Number(key.slice(8))}</span>
                </button>
              ))}
            </div>

            {!loaded ? (
              <p className="schedule-empty">Loading rooms for this week…</p>
            ) : loaded.error ? (
              <div className="schedule-empty">
                <p role="alert">{loaded.error}</p>
                <button type="button" className="button button-outline" onClick={() => { setWeek(null); setRetryKey((key) => key + 1) }}>Try again</button>
              </div>
            ) : rooms.length === 0 ? (
              <p className="schedule-empty">No active rooms were returned.</p>
            ) : (
              <>
                <p className="schedule-summary">
                  <strong>{freeCount}</strong> of {rooms.length} rooms have free time · open {hours.open_time}–{hours.close_time} ({timeZone})
                </p>
                <div className="schedule-legend">
                  <span><i className="legend-booked" /> Approved</span>
                  <span><i className="legend-hold" /> Pending (on hold)</span>
                  <span><i className="legend-free" /> Free</span>
                </div>
                <div className="daily-room-list">
                  {rooms.map((room) => (
                    <RoomCard
                      key={room.id}
                      room={room}
                      day={days.get(room.id)}
                      timeZone={timeZone}
                      expanded={expandedRoomId === room.id}
                      onToggle={() => setExpandedRoomId((current) => (current === room.id ? null : room.id))}
                    />
                  ))}
                </div>
              </>
            )}
            <p className="schedule-hint">Pending requests hold the time until an admin decides. Conflicts are checked again when you submit a booking.</p>
          </section>
        </div>
      )}
    </>
  )
}

export default RoomAvailabilityCalendar
