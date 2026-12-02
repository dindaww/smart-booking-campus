import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getFacilities,
  getRoomCategories,
  getRoomSchedule,
  getRooms,
} from '../services/roomService'
import RoomImage from '../components/RoomImage'
import useBookingPolicy from '../hooks/useBookingPolicy'
import { isRoomFreeBetween } from '../utils/roomSchedule'
import { timeToMinutes, zonedDateTimeToIso } from '../utils/campusTime'

const pageSize = 3

function RoomList() {
  const { timezone, openTime, closeTime, error: policyError } = useBookingPolicy()
  const [searchParams, setSearchParams] = useSearchParams()
  const [rooms, setRooms] = useState([])
  const [categories, setCategories] = useState([])
  const [facilityOptions, setFacilityOptions] = useState([])
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [keyword, setKeyword] = useState(() => searchParams.get('q') || '')
  const [building, setBuilding] = useState(() => searchParams.get('building') || '')
  const [category, setCategory] = useState(() => searchParams.get('category') || '')
  const [capacity, setCapacity] = useState('')
  const [facilities, setFacilities] = useState([])
  const [date, setDate] = useState(() => searchParams.get('date') || '')
  const [startTime, setStartTime] = useState(() => searchParams.get('start') || '')
  const [endTime, setEndTime] = useState(() => searchParams.get('end') || '')
  const [page, setPage] = useState(1)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true

    Promise.all([getRoomCategories(), getFacilities()])
      .then(([categoryResult, facilityResult]) => {
        if (!active) return
        setCategories(categoryResult.data || [])
        setFacilityOptions(facilityResult.data || [])
      })
      .catch(() => {
        // Catalog remains usable if optional filter metadata cannot be loaded.
      })
      .finally(() => { if (active) setCategoriesLoaded(true) })

    return () => {
      active = false
    }
  }, [])

  const queryRangeValid = Boolean(date && startTime && endTime && endTime > startTime)
  const outsideHours = queryRangeValid && (timeToMinutes(startTime) < timeToMinutes(openTime) || timeToMinutes(endTime) > timeToMinutes(closeTime))
  // Pilihan bisa berupa slug (dari link beranda) atau ID; backend hanya menerima category_id.
  const categoryId = categories.find((item) => String(item.id) === category || item.slug === category)?.id

  useEffect(() => {
    let active = true

    // Tunggu daftar kategori supaya slug dari link beranda bisa dikonversi ke ID sebelum menarik data.
    if (category && !categoriesLoaded) return undefined

    const fetchRooms = async () => {
      try {
        setLoading(true)
        setError('')

        const params = { page, per_page: pageSize }

        if (keyword.trim()) params.q = keyword.trim()
        if (building) params.building = building
        if (categoryId) params.category_id = categoryId
        if (capacity) params.min_capacity = Number(capacity)
        if (facilities.length) params.facility_ids = facilities

        if (queryRangeValid) {
          // Endpoint /rooms tidak punya filter jam. Ambil ruangan yang cocok dengan filter lain (maks. 100),
          // lalu buang yang bentrok dengan jadwal dari /rooms/schedule, dan bagi halaman di sisi klien.
          if (outsideHours) {
            setRooms([])
            setMeta({ current_page: 1, last_page: 1, total: 0 })
            return
          }
          const [catalog, schedule] = await Promise.all([
            getRooms({ ...params, page: 1, per_page: 100 }),
            getRoomSchedule({ from: date, to: date }),
          ])
          if (!active) return
          const startIso = zonedDateTimeToIso(date, startTime, timezone)
          const endIso = zonedDateTimeToIso(date, endTime, timezone)
          const bookingsByRoom = new Map((schedule.data?.rooms || []).map((room) => [room.id, room.bookings]))
          const free = (catalog.data || []).filter((room) => isRoomFreeBetween(bookingsByRoom.get(room.id) || [], startIso, endIso))
          const lastPage = Math.max(1, Math.ceil(free.length / pageSize))
          const currentPage = Math.min(page, lastPage)
          setRooms(free.slice((currentPage - 1) * pageSize, currentPage * pageSize))
          setMeta({ current_page: currentPage, last_page: lastPage, total: free.length })
          return
        }

        const result = await getRooms(params)
        if (!active) return

        setRooms(result.data || [])
        setMeta(result.meta || { current_page: page, last_page: 1, total: 0 })
      } catch (err) {
        if (!active) return
        setError(
          err.response?.data?.message ||
            'Failed to load rooms from the server.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchRooms()
    return () => {
      active = false
    }
  }, [page, keyword, building, categoryId, category, categoriesLoaded, capacity, facilities, date, startTime, endTime, queryRangeValid, outsideHours, timezone, retryKey])

  const resetFilters = () => {
    setKeyword('')
    setBuilding('')
    setCategory('')
    setCapacity('')
    setFacilities([])
    setDate('')
    setStartTime('')
    setEndTime('')
    setPage(1)
    setSearchParams({}, { replace: true })
  }

  const toggleFacility = (facilityId) => {
    setFacilities((current) =>
      current.includes(facilityId)
        ? current.filter((item) => item !== facilityId)
        : [...current, facilityId],
    )
    setPage(1)
  }

  const updateFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  return (
    <main className="content-wrap">
      <section className="page-heading">
        <div>
          <p className="eyebrow">CAMPUS SPACES</p>
          <h1>Find the right room</h1>
          <p className="muted">
            Explore learning, meeting, and laboratory spaces across campus.
          </p>
        </div>
      </section>

      {policyError && <p className="inline-message" role="alert">{policyError}</p>}
      <section className="search-panel">
        <div className="search-title">
          <div>
            <p className="eyebrow">ROOM SEARCH</p>
            <h2>Find a room for your activity</h2>
          </div>
          <button className="text-button" type="button" onClick={resetFilters}>
            Reset filters
          </button>
        </div>

        <div className="search-grid">
          <label className="field">
            Search by name or code
            <input value={keyword} onChange={updateFilter(setKeyword)} placeholder="e.g. classroom, R-201" />
          </label>
          <label className="field">
            Booking date
            <input type="date" value={date} onChange={updateFilter(setDate)} />
          </label>
          <label className="field">
            Start time
            <input type="time" value={startTime} onChange={updateFilter(setStartTime)} />
          </label>
          <label className="field">
            End time
            <input type="time" value={endTime} onChange={updateFilter(setEndTime)} />
          </label>
          <label className="field">
            Building
            <input value={building} onChange={updateFilter(setBuilding)} placeholder="Enter a building name" />
          </label>
          <label className="field">
            Room type
            <select value={categoryId ?? ''} onChange={updateFilter(setCategory)}>
              <option value="">All room types</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Minimum capacity
            <input type="number" min="1" value={capacity} onChange={updateFilter(setCapacity)} placeholder="Number of people" />
          </label>
        </div>
        {outsideHours && (
          <p className="muted" role="status">Rooms can only be booked between {openTime} and {closeTime}, so no rooms are shown for that time.</p>
        )}
        {(date || startTime || endTime) && !queryRangeValid && (
          <p className="muted" role="status">
            Select a date, start time, and end time (later than the start) to filter by availability.
          </p>
        )}
      </section>

      <section className="ai-room-section">
        <div className="ai-room-mark" aria-hidden="true">✦</div>
        <div className="ai-room-copy">
          <p className="eyebrow">SMART ROOM FINDER</p>
          <h2>Need help choosing a room?</h2>
          <p>Describe your activity, group size, and required facilities to find a suitable option.</p>
        </div>
        <Link className="button button-primary" to="/ai-recommendation">
          Get AI recommendations <span>→</span>
        </Link>
      </section>

      <div className="rooms-layout">
        <aside className="filter-panel">
          <div className="filter-heading">
            <h2>Facilities</h2>
            <span>{facilities.length || 'All'}</span>
          </div>
          <div className="check-list">
            {facilityOptions.map((facility) => (
              <label key={facility.id}>
                <input
                  type="checkbox"
                  checked={facilities.includes(facility.id)}
                  onChange={() => toggleFacility(facility.id)}
                />
                {facility.name}
              </label>
            ))}
          </div>
          <div className="availability-note">
            <span className="availability-dot" />
            {queryRangeValid
              ? 'Showing rooms available in your selected time range.'
              : 'Select a date and time to check actual availability.'}
          </div>
        </aside>

        <section className="room-results" aria-live="polite">
          <div className="results-toolbar">
            <p>
              <strong>{meta.total}</strong> rooms found
              {date && <> for <strong>{date}</strong></>}
              {queryRangeValid && <> · <strong>{startTime}–{endTime}</strong></>}
            </p>
          </div>

          {loading ? (
            <div className="empty-panel"><h2>Loading rooms...</h2><p className="muted">Fetching data from the database.</p></div>
          ) : error ? (
            <div className="empty-panel">
              <h2>Unable to load rooms</h2>
              <p className="muted">{error}</p>
              <button className="button button-outline" type="button" onClick={() => setRetryKey((current) => current + 1)}>Try again</button>
            </div>
          ) : rooms.length > 0 ? (
            <div className="room-card-list">
              {rooms.map((room) => (
                <article className="room-card" key={room.id}>
                  <Link to={`/rooms/${room.id}`} className="room-image-link">
                    <RoomImage src={room.image_url} category={room.category} alt={`Room ${room.name}`} />
                    <span className="room-type">{room.category?.name || 'Room'}</span>
                  </Link>
                  <div className="room-card-body">
                    <div className="room-title-row">
                      <div>
                        <p className="eyebrow">{room.code} · {room.building}</p>
                        <h2><Link to={`/rooms/${room.id}`}>{room.name}</Link></h2>
                      </div>
                    </div>
                    <p className="muted room-location">⌖ {room.building} · {room.floor}</p>
                    <div className="room-facts">
                      <span>♙ Capacity <strong>{room.capacity}</strong></span>
                      <span className={room.is_available === false ? 'status-unavailable' : 'status-available'}>
                        <i /> {room.is_available === false ? 'Unavailable' : 'Active'}
                      </span>
                    </div>
                    <div className="facility-tags">
                      {(room.facilities || []).slice(0, 4).map((facility) => <span key={facility.id}>{facility.name}</span>)}
                    </div>
                  </div>
                  <div className="room-card-action">
                    <Link className="button button-primary" to={`/rooms/${room.id}`}>View details <span>→</span></Link>
                    <small>View room information</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-panel">
              <h2>No rooms match your filters</h2>
              <p className="muted">Try changing your search or removing some filters.</p>
              <button className="button button-outline" type="button" onClick={resetFilters}>Clear filters</button>
            </div>
          )}

          {!loading && !error && meta.last_page > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button className="button button-outline" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>← Previous</button>
              <span>Page <strong>{meta.current_page}</strong> of {meta.last_page}</span>
              <button className="button button-outline" type="button" disabled={page >= meta.last_page} onClick={() => setPage((current) => Math.min(meta.last_page, current + 1))}>Next →</button>
            </nav>
          )}
        </section>
      </div>
    </main>
  )
}

export default RoomList
