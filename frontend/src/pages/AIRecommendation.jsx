import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getFacilities } from '../services/roomService'
import { getRoomRecommendations } from '../services/aiService'
import { getApiErrorMessage } from '../services/bookingService'
import useBookingPolicy from '../hooks/useBookingPolicy'
import { zonedDateTimeToIso } from '../utils/campusTime'

// Share the lookup across Strict Mode's development remount so it only makes one request.
let facilityOptionsRequest

function loadFacilityOptions() {
  if (!facilityOptionsRequest) {
    facilityOptionsRequest = getFacilities().then(
      (response) => { facilityOptionsRequest = null; return response },
      (error) => { facilityOptionsRequest = null; throw error },
    )
  }
  return facilityOptionsRequest
}

function AIRecommendation() {
  const { timezone, error: policyError } = useBookingPolicy()
  const [facilityOptions, setFacilityOptions] = useState([])
  const [facilitiesLoading, setFacilitiesLoading] = useState(true)
  const [facilitiesError, setFacilitiesError] = useState('')
  const [selectedFacilities, setSelectedFacilities] = useState([])
  const [activity, setActivity] = useState('')
  const [attendees, setAttendees] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null) // { rooms, criteria }
  const resultsRef = useRef(null)

  useEffect(() => {
    let active = true
    // Nama fasilitas diambil dari database agar cocok dengan pencocokan di backend.
    loadFacilityOptions()
      .then((response) => { if (active) setFacilityOptions(response.data || []) })
      .catch((requestError) => {
        if (active) setFacilitiesError(getApiErrorMessage(requestError, 'Facilities could not be loaded.'))
      })
      .finally(() => { if (active) setFacilitiesLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (result) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [result])

  const toggleFacility = (name) => {
    setSelectedFacilities((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (loading) return
    setError('')
    setResult(null)

    const startAt = new Date(zonedDateTimeToIso(date, startTime, timezone))
    const endAt = new Date(zonedDateTimeToIso(date, endTime, timezone))

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      setError('End time must be later than start time.')
      return
    }
    if (startAt <= new Date()) {
      setError('The schedule must be in the future.')
      return
    }

    setLoading(true)
    try {
      const response = await getRoomRecommendations({
        attendees: Number(attendees),
        // Backend memfilter berdasarkan ID fasilitas, bukan nama.
        facility_ids: facilityOptions.filter((facility) => selectedFacilities.includes(facility.name)).map((facility) => facility.id),
        start_at: startAt.toISOString(),
        end_at: endAt.toISOString(),
        activity_type: activity.trim() || undefined,
      })
      // Backend: data.recommendations = daftar ruangan. Fasilitas yang cocok dihitung dari pilihan pengguna.
      const rooms = (response.data?.recommendations || []).map((room) => {
        const names = (room.facilities || []).map((facility) => facility.name)
        return {
          room,
          available: room.available,
          all_facilities: names,
          matched_facilities: names.filter((name) => selectedFacilities.includes(name)),
        }
      })
      setResult({
        rooms,
        criteria: { date, startTime, endTime, attendees: Number(attendees), facilities: selectedFacilities },
      })
    } catch (requestError) {
      setResult(null)
      setError(getApiErrorMessage(requestError, 'Could not get recommendations. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="content-wrap narrow-content">
      <section className="page-heading">
        <div>
          <p className="eyebrow">SMART ROOM FINDER</p>
          <h1>Recommended rooms</h1>
          <p className="muted">
            Tell us about your activity to find a suitable room.
          </p>
        </div>
      </section>

      {policyError && <p className="inline-message" role="alert">{policyError}</p>}
      <section className="recommendation-panel">
        <div className="ai-intro">
          <span aria-hidden="true">✦</span>
          <div>
            <strong>Room recommendations</strong>
            <p>Rooms are ranked by capacity fit and matching facilities, and only rooms that are free for your time are shown.</p>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field full-field">
            Activity type
            <input value={activity} onChange={(event) => setActivity(event.target.value)} maxLength={100} placeholder="e.g. group discussion" />
            <small className="field-hint">Optional. Used as the activity type in your recommendation request.</small>
          </label>
          <label className="field">
            Number of people
            <input
              required
              type="number"
              min="1"
              max="5000"
              value={attendees}
              onChange={(event) => setAttendees(event.target.value)}
              placeholder="Number of people"
            />
          </label>
          <label className="field">
            Booking date
            <input required type="date" value={date} min={new Date().toLocaleDateString('en-CA')} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="field">
            Start time
            <input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
          </label>
          <label className="field">
            End time
            <input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
          </label>
          <fieldset className="field full-field facility-field">
            <legend>Required facilities</legend>
            <div>
              {facilitiesLoading && <span className="muted" role="status">Loading facilities...</span>}
              {!facilitiesLoading && !facilitiesError && facilityOptions.length === 0 && <span className="muted">No facilities are available.</span>}
              {facilitiesError && <span className="field-error" role="alert">{facilitiesError}</span>}
              {facilityOptions.map((facility) => (
                <label key={facility.id}>
                  <input
                    type="checkbox"
                    checked={selectedFacilities.includes(facility.name)}
                    onChange={() => toggleFacility(facility.name)}
                  />
                  {facility.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="full-field">
            <button className="button button-primary" type="submit" disabled={loading}>
              {loading ? 'Finding rooms...' : 'Find Recommended Rooms'} <span>→</span>
            </button>
            {error && <p className="inline-message" role="alert">{error}</p>}
          </div>
        </form>

        <p className="source-caption">
          Availability is checked against current pending and approved bookings. The final request is validated again when you submit it.
        </p>
      </section>

      {result && (
        <section className="ai-results" ref={resultsRef} aria-live="polite" aria-labelledby="ai-results-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">RESULTS</p>
              <h2 id="ai-results-heading">
                {result.rooms.length > 0
                  ? `${result.rooms.length} room${result.rooms.length > 1 ? 's' : ''} match your request`
                  : 'No matching rooms'}
              </h2>
              <p className="muted">
                {result.criteria.attendees} people · {result.criteria.date} · {result.criteria.startTime}–{result.criteria.endTime}
              </p>
            </div>
          </div>

          {result.rooms.length === 0 ? (
            <div className="empty-panel">
              <p>No room is free for that time with that capacity. Try another time, a smaller group, or fewer required facilities.</p>
            </div>
          ) : (
            <div className="ai-result-list">
              {result.rooms.map((item, index) => {
                const { room } = item
                const canBook = item.available === true
                const matched = item.matched_facilities || []
                const others = (item.all_facilities || []).filter((name) => !matched.includes(name))
                return (
                  <article className="ai-result-card" key={room.id}>
                    <div className="ai-rank" aria-hidden="true">{index + 1}</div>
                    <div className="ai-result-body">
                      <div className="ai-result-head">
                        <div>
                          <p className="eyebrow">{room.code} · {room.building}</p>
                          <h3>{room.name}</h3>
                          <p className="muted">⌖ {room.building} · {room.floor} · Capacity {room.capacity}</p>
                        </div>
                        {selectedFacilities.length > 0 && (
                          <span className="match-badge" title="Required facilities this room has">
                            {matched.length}/{selectedFacilities.length} facilities
                          </span>
                        )}
                      </div>
                      <div className="facility-tags">
                        {matched.map((name) => <span key={name} className="facility-match">✓ {name}</span>)}
                        {others.map((name) => <span key={name} className="facility-other">{name}</span>)}
                      </div>
                      {item.reason && <p className="ai-reason">{item.reason}</p>}
                    </div>
                    <div className="ai-result-action">
                      <Link
                        className="button button-primary"
                        to={canBook ? `/booking/new/${room.id}` : `/rooms/${room.id}`}
                        state={{
                          slot: { date: result.criteria.date, start: result.criteria.startTime, end: result.criteria.endTime },
                          attendees: result.criteria.attendees,
                        }}
                      >
                        {canBook ? 'Book this room' : 'Check room availability'} <span>→</span>
                      </Link>
                      <Link className="text-link" to={`/rooms/${room.id}`}>View details</Link>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default AIRecommendation
