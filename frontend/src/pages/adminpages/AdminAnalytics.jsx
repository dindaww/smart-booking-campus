import { useEffect, useState } from 'react'
import { getAdminRoomAnalytics, getAdminSummary } from '../../services/adminService'
import { getRoomCategories } from '../../services/roomService'
import { getApiErrorMessage } from '../../services/bookingService'

function toDateInput(value) {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

function AdminAnalytics() {
  const today = new Date()
  const initialFrom = new Date(today)
  initialFrom.setDate(initialFrom.getDate() - 29)
  const [filters, setFilters] = useState({ from: toDateInput(initialFrom), to: toDateInput(today), category: '' })
  const [appliedFilters, setAppliedFilters] = useState(filters)
  const [categories, setCategories] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getRoomCategories().then((response) => { if (active) setCategories(response.data || []) }).catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const params = { from: appliedFilters.from || undefined, to: appliedFilters.to || undefined }
    Promise.all([
      getAdminSummary(params),
      getAdminRoomAnalytics({ ...params, category: appliedFilters.category || undefined }),
    ])
      .then(([summary, rooms]) => {
        if (active) {
          setData({ summary, rooms: rooms.data || [], meta: rooms.meta || {} })
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) {
          setData(null)
          setError(getApiErrorMessage(requestError, 'Could not load analytics.'))
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [appliedFilters])

  const applyFilters = (event) => {
    event.preventDefault()
    if (filters.from && filters.to && filters.to < filters.from) {
      setError('End date must be the same as or later than start date.')
      return
    }
    setLoading(true)
    setAppliedFilters(filters)
  }

  const summary = data?.summary
  const inactiveRooms = summary ? Math.max(0, (summary.rooms?.total || 0) - (summary.rooms?.active || 0) - (summary.rooms?.maintenance || 0)) : 0

  return <main className="admin-content">
    <div className="admin-page-heading"><div><p className="eyebrow">REPORTS</p><h1>Analytics</h1><p className="muted">Booking totals and approved room usage from the analytics API.</p></div></div>
    <form className="admin-user-filters" onSubmit={applyFilters}>
      <label className="field">From<input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
      <label className="field">To<input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
      <label className="field">Room category<select value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}><option value="">All categories</option>{categories.map((item) => <option value={item.slug || item.id} key={item.id}>{item.name}</option>)}</select></label>
      <button className="button button-primary" type="submit">Apply filters</button>
    </form>

    {error && <p className="inline-message" role="alert">{error}</p>}
    {loading && <p className="muted admin-inline" role="status">Loading analytics…</p>}
    {!loading && data && <>
      <section className="admin-stat-grid">
        <article><span>Total bookings</span><strong>{summary?.bookings?.total ?? 0}</strong><small>By booking start date in the selected period</small></article>
        <article><span>Pending</span><strong>{summary?.bookings?.pending ?? 0}</strong><small>Awaiting review</small></article>
        <article><span>Approved</span><strong>{summary?.bookings?.approved ?? 0}</strong><small>Confirmed bookings</small></article>
        <article><span>Rejected / cancelled</span><strong>{(summary?.bookings?.rejected ?? 0) + (summary?.bookings?.cancelled ?? 0)}</strong><small>{summary?.bookings?.rejected ?? 0} rejected · {summary?.bookings?.cancelled ?? 0} cancelled</small></article>
        <article><span>Rooms</span><strong>{summary?.rooms?.total ?? 0}</strong><small>{summary?.rooms?.active ?? 0} active · {summary?.rooms?.maintenance ?? 0} maintenance · {inactiveRooms} inactive</small></article>
        <article><span>Users</span><strong>{summary?.users?.total ?? 0}</strong><small>{summary?.users?.active ?? 0} active · {summary?.users?.suspended ?? 0} suspended</small></article>
      </section>

      <section className="admin-table-card">
        <div className="admin-card-heading"><div><h2>Room utilization</h2><p>Approved bookings in the selected period</p></div></div>
        <div className="admin-table-scroll"><table>
          <thead><tr><th>Room</th><th>Building</th><th>Category</th><th>Approved bookings</th><th>Booked hours</th><th>Utilization</th></tr></thead>
          <tbody>{data.rooms.length === 0 ? <tr><td colSpan="6" className="muted">No room usage data for this period.</td></tr> : data.rooms.map((room) => <tr key={room.room_id}><td><strong>{room.name}</strong><small>{room.code}</small></td><td>{room.building}</td><td>{room.category || '—'}</td><td>{room.approved_bookings_count}</td><td>{room.booked_hours}</td><td>{room.utilization_percentage}%</td></tr>)}</tbody>
        </table></div>
        {data.meta.metric_definition && <p className="source-caption admin-caption">{data.meta.metric_definition}</p>}
      </section>
    </>}
  </main>
}

export default AdminAnalytics
