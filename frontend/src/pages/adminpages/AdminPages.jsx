import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  createFacility,
  createRoom,
  deleteFacility,
  deleteRoom,
  getAdminBookings,
  getAdminRooms,
  getAdminSummary,
  updateBookingStatus,
  updateFacility,
  updateRoom,
  uploadRoomPhoto,
} from '../../services/adminService'
import {
  getFacilities,
  getRoomCategories,
  getRoomDetail,
} from '../../services/roomService'
import { getApiErrorMessage } from '../../services/bookingService'
import { getSafeDocumentUrl } from '../../utils/documentUrl'

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' })
const timeFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' })
const MAX_PHOTO_BYTES = 4 * 1024 * 1024
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : '—')
const formatTime = (value) => (value ? timeFormatter.format(new Date(value)) : '')
const capitalize = (value = '') => value.charAt(0).toUpperCase() + value.slice(1)
const bookingReference = (booking) => booking?.public_ref ?? '—'

const ROOM_STATUS_CLASS = { active: 'status-approved', maintenance: 'status-pending', inactive: 'status-cancelled' }

function RoomStatusPill({ status }) {
  return <span className={`status-pill ${ROOM_STATUS_CLASS[status] || 'status-cancelled'}`}>{capitalize(status)}</span>
}

function LoadingPanel({ text = 'Loading...' }) {
  return <p className="muted admin-inline">{text}</p>
}

/* ------------------------------------------------------------------ Dashboard */

function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [roomError, setRoomError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      getAdminSummary(),
      getAdminBookings({ per_page: 5 }),
      getAdminBookings({ status: 'pending', per_page: 1 }),
    ])
      .then(([summary, recent, pending]) => {
        if (!active) return
        setData({
          summary,
          recent: recent.data || [],
          totalBookings: recent.meta?.total ?? 0,
          pending: pending.meta?.total ?? 0,
          rooms: [],
        })
        // Keep summary and booking data available even when the missing room-list route fails.
        getAdminRooms({ per_page: 5 }).then((rooms) => {
          if (active) setData((current) => current ? { ...current, rooms: rooms.data || [] } : current)
        }).catch((requestError) => {
          if (active) setRoomError(getApiErrorMessage(requestError, 'Admin room listing is unavailable.'))
        })
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load the dashboard.'))
      })
    return () => { active = false }
  }, [])

  return (
    <main className="admin-content">
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p className="muted">Campus room booking activity summary.</p>
        </div>
        <span className="date-chip">{new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(new Date())}</span>
      </div>

      {error && <p className="inline-message" role="alert">{error}</p>}
      {!data && !error && <LoadingPanel text="Loading dashboard..." />}

      {data && (
        <>
          <div className="admin-stat-grid">
            <article>
              <span>Total rooms</span>
              <strong>{data.summary?.rooms?.total ?? 0}</strong>
              <small>{data.summary?.rooms?.active ?? 0} active · {(data.summary?.rooms?.total ?? 0) - (data.summary?.rooms?.active ?? 0)} not active</small>
            </article>
            <article>
              <span>Total users</span>
              <strong>{data.summary?.users?.total ?? 0}</strong>
              <small>{data.summary?.users?.active ?? 0} active</small>
            </article>
            <article>
              <span>Total bookings</span>
              <strong>{data.totalBookings}</strong>
              <small>All time</small>
            </article>
            <article>
              <span>Awaiting approval</span>
              <strong>{data.pending}</strong>
              <small>Requires administrator review</small>
            </article>
          </div>

          <section className="admin-table-card">
            <div className="admin-card-heading">
              <div>
                <h2>Recent bookings</h2>
                <p>Latest requests from users</p>
              </div>
              <Link to="/admin/bookings" className="text-link">View all →</Link>
            </div>
            <div className="admin-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Requester</th>
                    <th>Room</th>
                    <th>Schedule</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.length === 0 && (
                    <tr><td colSpan="5" className="muted">No bookings yet.</td></tr>
                  )}
                  {data.recent.map((booking) => (
                    <tr key={booking.id}>
                      <td>{bookingReference(booking)}</td>
                      <td>{booking.user?.name || '—'}</td>
                      <td>{booking.room?.name || '—'}</td>
                      <td>
                        {formatDate(booking.start_at)}
                        <small>{formatTime(booking.start_at)}–{formatTime(booking.end_at)}</small>
                      </td>
                      <td><span className={`status-pill status-${booking.status}`}>{capitalize(booking.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-table-card">
            <div className="admin-card-heading">
              <div>
                <h2>Room summary</h2>
                <p>Capacity and status</p>
              </div>
              <Link to="/admin/rooms" className="text-link">Manage rooms →</Link>
            </div>
            <div className="admin-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Room name</th>
                    <th>Location</th>
                    <th>Capacity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rooms.length === 0 && (
                    <tr><td colSpan="5" className="muted">{roomError || 'Room data is not available.'}</td></tr>
                  )}
                  {data.rooms.map((room) => (
                    <tr key={room.id}>
                      <td>{room.code}</td>
                      <td>{room.name}</td>
                      <td>{room.building}</td>
                      <td>{room.capacity} people</td>
                      <td><RoomStatusPill status={room.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  )
}

/* ------------------------------------------------------------ Room management */

function RoomManagement() {
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [rooms, setRooms] = useState([])
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 10, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      getAdminRooms({ q: keyword.trim() || undefined, status: statusFilter || undefined, page, per_page: 10 })
        .then((response) => {
          if (!active) return
          setRooms(response.data || [])
          setMeta(response.meta || { current_page: page, last_page: 1, per_page: 10, total: 0 })
          setError('')
        })
        .catch((requestError) => {
          if (active) setError(getApiErrorMessage(requestError, 'Could not load rooms.'))
        })
        .finally(() => { if (active) setLoading(false) })
    }, keyword ? 300 : 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [keyword, statusFilter, page, reloadKey])

  const handleDelete = async (room) => {
    if (!window.confirm(`Delete room "${room.name}"? This cannot be undone.`)) return
    setMessage('')
    try {
      await deleteRoom(room.id)
      setMessage(`Room "${room.name}" was deleted.`)
      setLoading(true)
      if (rooms.length === 1 && page > 1) {
        setPage((current) => current - 1)
      } else {
        setReloadKey((current) => current + 1)
      }
    } catch (requestError) {
      setMessage(requestError?.response?.status === 409
        ? 'This room cannot be deleted because it still has active or pending bookings.'
        : getApiErrorMessage(requestError, 'Could not delete this room.'))
    }
  }

  return (
    <main className="admin-content">
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">INVENTORY</p>
          <h1>Room Management</h1>
          <p className="muted">Manage campus room information and facilities.</p>
        </div>
        <Link className="button button-primary" to="/admin/rooms/new">＋ Add room</Link>
      </div>

      <section className="admin-table-card">
        <div className="admin-filter-row">
          <input
            value={keyword}
            onChange={(event) => { setKeyword(event.target.value); setPage(1); setLoading(true) }}
            placeholder="Search by name, code, or building..."
            aria-label="Search rooms"
          />
          <select
            value={statusFilter}
            onChange={(event) => { setStatusFilter(event.target.value); setPage(1); setLoading(true) }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
          <span>{rooms.length} rooms</span>
        </div>

        {loading ? (
          <LoadingPanel text="Loading rooms..." />
        ) : error ? (
          <p className="inline-message admin-inline" role="alert">{error}</p>
        ) : (
          <div className="admin-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Location</th>
                  <th>Capacity</th>
                  <th>Facilities</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rooms.length === 0 && (
                  <tr><td colSpan="6" className="muted">No rooms match your search.</td></tr>
                )}
                {rooms.map((room) => (
                  <tr key={room.id}>
                    <td>
                      <strong>{room.name}</strong>
                      <small>{room.code} · {room.category?.name || 'No category'}</small>
                    </td>
                    <td>
                      {room.building}
                      <small>{room.floor}</small>
                    </td>
                    <td>{room.capacity} people</td>
                    <td>
                      {(room.facilities || []).slice(0, 2).map((facility) => facility.name).join(', ') || '—'}
                      {(room.facilities || []).length > 2 && <small>+{room.facilities.length - 2} more</small>}
                    </td>
                    <td><RoomStatusPill status={room.status} /></td>
                    <td>
                      <div className="table-actions">
                        <Link to={`/admin/rooms/${room.id}/edit`}>Edit</Link>
                        <button type="button" className="danger-action" onClick={() => handleDelete(room)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !error && meta.last_page > 1 && (
          <nav className="pagination" aria-label="Room pages">
            <button className="button button-outline" type="button" disabled={meta.current_page <= 1} onClick={() => { setPage((current) => current - 1); setLoading(true) }}>← Previous</button>
            <span>Page <strong>{meta.current_page}</strong> of {meta.last_page} · {meta.per_page} per page</span>
            <button className="button button-outline" type="button" disabled={meta.current_page >= meta.last_page} onClick={() => { setPage((current) => Math.min(meta.last_page, current + 1)); setLoading(true) }}>Next →</button>
          </nav>
        )}
        {message && <p className="inline-message admin-inline" role="status">{message}</p>}
      </section>
    </main>
  )
}

function RoomForm({ room, categories, facilities, isEdit }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: room?.name || '',
    code: room?.code || '',
    building: room?.building || '',
    floor: room?.floor || '',
    capacity: room?.capacity ? String(room.capacity) : '',
    category_id: room?.category?.id ? String(room.category.id) : '',
    description: room?.description || '',
    status: room?.status || 'active',
    facilities: (room?.facilities || []).map((facility) => facility.id),
  })
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [savedId, setSavedId] = useState(null) // jika simpan berhasil tapi unggah foto gagal, kirim ulang = update
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  const setField = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))
  const toggleFacility = (id) => setForm((current) => ({
    ...current,
    facilities: current.facilities.includes(id)
      ? current.facilities.filter((item) => item !== id)
      : [...current.facilities, id],
  }))

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    setPhotoError('')
    setPhoto(null)
    setPhotoPreview('')
    if (!file) return
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setPhotoError('Please choose a JPEG, PNG, or WEBP image.')
    } else if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('The photo must be 4 MB or smaller.')
    } else {
      setPhoto(file)
      setPhotoPreview(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (photoError) return
    setMessage('')
    setSubmitting(true)

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      category_id: Number(form.category_id),
      building: form.building.trim(),
      floor: form.floor.trim(),
      capacity: Number(form.capacity),
      description: form.description.trim() || null,
      status: form.status,
      facilities: form.facilities,
    }

    try {
      let id = savedId || (isEdit ? room.id : null)
      if (id) {
        await updateRoom(id, payload)
      } else {
        const created = await createRoom(payload)
        id = created.id
        setSavedId(id)
      }

      if (photo) {
        try {
          await uploadRoomPhoto(id, photo)
        } catch (photoRequestError) {
          setMessage(`Room saved, but the photo could not be uploaded: ${getApiErrorMessage(photoRequestError, 'upload failed.')} Fix the photo and save again.`)
          setSubmitting(false)
          return
        }
      }

      navigate('/admin/rooms')
    } catch (requestError) {
      setMessage(getApiErrorMessage(requestError, 'Could not save this room.'))
      setSubmitting(false)
    }
  }

  return (
    <form className="admin-form-card" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label className="field full-field room-photo-field">
          Room photo
          {(photoPreview || room?.image_url) && <img className="admin-room-thumb" src={photoPreview || room.image_url} alt={photoPreview ? 'Preview of selected room photo' : `Current photo of ${room.name}`} />}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} aria-invalid={Boolean(photoError)} />
          <small className={photoError ? 'field-error' : 'field-hint'} role={photoError ? 'alert' : undefined}>
            {photoError || (photo ? `Selected: ${photo.name}` : 'JPG, PNG, or WebP · maximum 4 MB. Leave empty to keep the current photo.')}
          </small>
        </label>
        <label className="field">
          Room name
          <input value={form.name} onChange={setField('name')} required maxLength="150" placeholder="e.g. Smart Classroom A" />
        </label>
        <label className="field">
          Room code
          <input value={form.code} onChange={setField('code')} required maxLength="50" placeholder="e.g. R-201" />
        </label>
        <label className="field">
          Building
          <input value={form.building} onChange={setField('building')} required maxLength="100" />
        </label>
        <label className="field">
          Floor
          <input value={form.floor} onChange={setField('floor')} required maxLength="50" />
        </label>
        <label className="field">
          Capacity
          <input value={form.capacity} onChange={setField('capacity')} type="number" min="1" max="5000" required />
        </label>
        <label className="field">
          Room type
          <select value={form.category_id} onChange={setField('category_id')} required>
            <option value="">Select a type</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="field full-field">
          Description
          <textarea rows="3" value={form.description} onChange={setField('description')} maxLength="2000" />
        </label>
        <fieldset className="field full-field facility-field">
          <legend>Facilities</legend>
          <div>
            {facilities.map((facility) => (
              <label key={facility.id}>
                <input
                  type="checkbox"
                  checked={form.facilities.includes(facility.id)}
                  onChange={() => toggleFacility(facility.id)}
                />
                {facility.name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          Status
          <select value={form.status} onChange={setField('status')}>
            <option value="active">Active</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>
      {message && <p className="inline-message" role="alert">{message}</p>}
      <div className="form-actions">
        <button type="button" className="button button-outline" onClick={() => navigate('/admin/rooms')}>Cancel</button>
        <button className="button button-primary" type="submit" disabled={submitting || Boolean(photoError)}>
          {submitting ? 'Saving...' : isEdit || savedId ? 'Save changes' : 'Save room'}
        </button>
      </div>
    </form>
  )
}

function RoomEditor() {
  const { roomId } = useParams()
  const isEdit = Boolean(roomId)
  const key = roomId || 'new'
  const [state, setState] = useState({ key: '' })

  useEffect(() => {
    let active = true
    Promise.all([
      getRoomCategories(),
      getFacilities(),
      isEdit ? getRoomDetail(roomId) : Promise.resolve(null),
    ])
      .then(([categories, facilities, room]) => {
        if (active) {
          setState({ key, categories: categories.data || [], facilities: facilities.data || [], room: room?.data || null })
        }
      })
      .catch((requestError) => {
        if (active) setState({ key, error: getApiErrorMessage(requestError, 'Could not load this room.') })
      })
    return () => { active = false }
  }, [roomId, isEdit, key])

  const loading = state.key !== key

  return (
    <main className="admin-content">
      <Link to="/admin/rooms" className="back-link">← Room Management</Link>
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">ROOM INVENTORY</p>
          <h1>{isEdit ? 'Edit room' : 'Add room'}</h1>
          <p className="muted">Enter basic room details and facilities.</p>
        </div>
      </div>

      {loading ? (
        <LoadingPanel text="Loading form..." />
      ) : state.error ? (
        <section className="empty-panel">
          <h2>Unable to open this form</h2>
          <p className="muted" role="alert">{state.error}</p>
          <Link to="/admin/rooms">Back</Link>
        </section>
      ) : (
        <RoomForm key={key} room={state.room} categories={state.categories} facilities={state.facilities} isEdit={isEdit} />
      )}
    </main>
  )
}

/* ------------------------------------------------------- Facility management */

function FacilityManagement() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingName, setEditingName] = useState('')
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const nameInputRef = useRef(null)

  useEffect(() => {
    let active = true
    getFacilities()
      .then((response) => {
        if (!active) return
        setItems(response.data || [])
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load facilities.'))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reloadKey])

  const reload = () => setReloadKey((current) => current + 1)

  const run = async (action, successMessage) => {
    setBusy(true)
    setMessage('')
    try {
      await action()
      setMessage(successMessage)
      reload()
      return true
    } catch (requestError) {
      setMessage(getApiErrorMessage(requestError, 'The action could not be completed.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleAdd = async (event) => {
    event.preventDefault()
    const name = newName.trim()
    if (!name) {
      setMessage('Enter a facility name first.')
      nameInputRef.current?.focus()
      return
    }
    if (await run(() => createFacility(name), `Facility "${name}" was added.`)) setNewName('')
  }

  const handleSaveEdit = async (event) => {
    event.preventDefault()
    const name = editingName.trim()
    if (!name) return
    if (await run(() => updateFacility(editingId, name), 'Facility updated.')) setEditingId(null)
  }

  const handleDelete = async (facility) => {
    if (!window.confirm(`Delete facility "${facility.name}"?`)) return
    await run(() => deleteFacility(facility.id), `Facility "${facility.name}" was deleted.`)
  }

  return (
    <main className="admin-content">
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">MASTER DATA</p>
          <h1>Facility Management</h1>
          <p className="muted">Facilities that can be assigned to rooms.</p>
          <p className="muted">Room usage counts are not included in the facilities API response.</p>
        </div>
      </div>

      <section className="admin-table-card">
        <div className="admin-card-heading">
          <div>
            <h2>Facility list</h2>
            <p>{items.length} facilities</p>
          </div>
        </div>

        <form className="inline-add-form" onSubmit={handleAdd}>
          <label className="field">
            New facility name
            <input ref={nameInputRef} value={newName} onChange={(event) => setNewName(event.target.value)} maxLength="100" placeholder="e.g. Microphone" />
          </label>
          <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving...' : '＋ Add facility'}</button>
        </form>
        {message && <p className="inline-message admin-inline" role="status">{message}</p>}

        {loading ? (
          <LoadingPanel text="Loading facilities..." />
        ) : error ? (
          <p className="inline-message admin-inline" role="alert">{error}</p>
        ) : (
          <div className="facility-admin-list">
            {items.length === 0 && <p className="muted admin-inline">No facilities yet.</p>}
            {items.map((facility) => (
              <div key={facility.id}>
                <span className="facility-admin-icon">◇</span>
                {editingId === facility.id ? (
                  <form className="inline-edit-form" onSubmit={handleSaveEdit}>
                    <input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      aria-label={`Rename ${facility.name}`}
                      maxLength="100"
                      autoFocus
                    />
                    <button type="submit" disabled={busy || !editingName.trim()}>Save</button>
                    <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <strong>{facility.name}</strong>
                    <button type="button" onClick={() => { setEditingId(facility.id); setEditingName(facility.name) }}>Edit</button>
                    <button type="button" className="danger-action" onClick={() => handleDelete(facility)}>Delete</button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

/* ----------------------------------------------------------- Booking management */

function RejectDialog({ booking, busy, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  const textareaRef = useRef(null)

  useEffect(() => {
    textareaRef.current?.focus()
    const handleKey = (event) => { if (event.key === 'Escape') onCancel() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onCancel])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <form
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-title"
        onSubmit={(event) => { event.preventDefault(); onConfirm(reason.trim()) }}
      >
        <h2 id="reject-title">Reject {bookingReference(booking)}</h2>
        <p>The requester will see this reason in their notification.</p>
        <label className="field">
          Reason for rejection
          <textarea ref={textareaRef} rows="4" required maxLength="1000" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <div className="modal-actions">
          <button type="button" className="button button-outline" onClick={onCancel}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={busy || !reason.trim()}>
            {busy ? 'Rejecting...' : 'Reject booking'}
          </button>
        </div>
      </form>
    </div>
  )
}

function BookingDetailDialog({ booking, busy, onClose, onApprove, onReject }) {
  const rawDocuments = booking.requirement_documents ?? booking.requirement_files ?? booking.requirement_file
  const documents = (Array.isArray(rawDocuments) ? rawDocuments : rawDocuments ? [rawDocuments] : [])
    .map((document, index) => {
      if (typeof document === 'string') {
        const url = getSafeDocumentUrl(document)
        return { url, previewUrl: url, downloadUrl: url, name: `Requirement document ${index + 1}` }
      }
      const url = getSafeDocumentUrl(document?.url)
        || getSafeDocumentUrl(document?.download_url)
        || getSafeDocumentUrl(document?.preview_url)
      return {
        url,
        previewUrl: getSafeDocumentUrl(document?.preview_url) || url,
        downloadUrl: getSafeDocumentUrl(document?.download_url) || url,
        name: document?.name || document?.file_name || `Requirement document ${index + 1}`,
      }
    })
    .filter((document) => typeof document.url === 'string' && document.url.trim())

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal-card admin-booking-detail" role="dialog" aria-modal="true" aria-labelledby="admin-booking-detail-title">
        <div className="admin-card-heading">
          <div><p className="eyebrow">BOOKING DETAIL</p><h2 id="admin-booking-detail-title">{bookingReference(booking)}</h2></div>
          <button type="button" className="button button-outline" onClick={onClose}>Close</button>
        </div>
        <section className="admin-booking-detail-section">
          <h3>Booking Information</h3>
          <dl className="admin-booking-detail-grid">
            <div><dt>Requester</dt><dd>{booking.user?.name || '—'}{booking.user?.email ? ` · ${booking.user.email}` : ''}</dd></div>
            <div><dt>Room</dt><dd>{booking.room?.name || '—'}{booking.room?.code ? ` (${booking.room.code})` : ''}{booking.room?.building ? ` · ${booking.room.building}` : ''}{booking.room?.floor != null ? ` · Floor ${booking.room.floor}` : ''}</dd></div>
            <div><dt>Date and time</dt><dd>{formatDate(booking.start_at)} · {formatTime(booking.start_at)}–{formatTime(booking.end_at)}</dd></div>
            <div><dt>Attendees</dt><dd>{booking.attendees ?? '—'}</dd></div>
            <div className="full-field"><dt>Purpose</dt><dd>{booking.purpose || '—'}</dd></div>
            <div><dt>Status</dt><dd><span className={`status-pill status-${booking.status}`}>{capitalize(booking.status)}</span></dd></div>
            {booking.rejection_reason && <div><dt>Review note</dt><dd>{booking.rejection_reason}</dd></div>}
          </dl>
        </section>
        <section className="admin-booking-detail-section">
          <h3>Requirement Documents</h3>
          {documents.length ? (
            <ul className="admin-requirement-documents">
              {documents.map((document, index) => (
                <li key={`${document.url}-${index}`}>
                  <span>{document.name}</span>
                  <div className="table-actions">
                    {document.previewUrl && <a href={document.previewUrl} target="_blank" rel="noopener">Preview</a>}
                    {document.downloadUrl && <a href={document.downloadUrl} download={document.name}>Download</a>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted admin-document-empty">{rawDocuments == null
              ? 'The current booking response does not include requirement document data.'
              : 'No requirement documents are available for this booking.'}</p>
          )}
        </section>
        <section className="admin-booking-detail-section">
          <h3>Booking Review / Approval</h3>
          {booking.status === 'pending' ? (
            <div className="table-actions">
              <button type="button" className="button button-primary" disabled={busy} onClick={onApprove}>{busy ? 'Saving...' : 'Approve booking'}</button>
              <button type="button" className="button danger-action" disabled={busy} onClick={onReject}>Reject booking</button>
            </div>
          ) : <p className="muted">This booking has already been reviewed.</p>}
        </section>
      </section>
    </div>
  )
}

function BookingManagement() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [roomId, setRoomId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [filters, setFilters] = useState({ q: '', from: '', to: '', room_id: '' })
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null) // { data, meta }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [summary, setSummary] = useState(null)
  const [summaryError, setSummaryError] = useState('')

  useEffect(() => {
    let active = true
    getAdminSummary()
      .then((data) => { if (active) setSummary(data?.bookings || null) })
      .catch((requestError) => {
        if (active) setSummaryError(getApiErrorMessage(requestError, 'Booking summary is unavailable.'))
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    getAdminBookings({ status: status || undefined, q: filters.q || undefined, room_id: filters.room_id || undefined, from: filters.from || undefined, to: filters.to || undefined, page, per_page: 15 })
      .then((response) => {
        if (!active) return
        setResult(response)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError, 'Could not load bookings.'))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [status, filters, page, reloadKey])

  const bookings = result?.data || []
  const meta = result?.meta || { current_page: 1, last_page: 1, total: 0 }

  const decide = async (booking, payload) => {
    setBusyId(booking.id)
    setMessage('')
    try {
      await updateBookingStatus(booking.id, payload)
      setMessage(`${bookingReference(booking)} was ${payload.status}.`)
      setRejecting(null)
      setLoading(true)
      setReloadKey((current) => current + 1)
      return true
    } catch (requestError) {
      // Termasuk 409 bila slot sudah disetujui untuk booking lain.
      setMessage(getApiErrorMessage(requestError, 'The decision could not be saved.'))
      setRejecting(null)
      return false
    } finally {
      setBusyId(null)
    }
  }

  const applyFilters = (event) => {
    event.preventDefault()
    if (fromDate && toDate && toDate < fromDate) {
      setMessage('End date must be the same as or later than start date.')
      return
    }
    setMessage('')
    setPage(1)
    setFilters({ q: search.trim(), room_id: roomId, from: fromDate, to: toDate })
    setLoading(true)
  }

  return (
    <main className="admin-content">
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">BOOKING ACTIVITY</p>
          <h1>Booking Management</h1>
          <p className="muted">View bookings across all statuses and review pending requests.</p>
        </div>
      </div>

      <div className="admin-stat-grid booking-status-overview" aria-label="Booking status totals">
        {[
          ['Total bookings', summary?.total],
          ['Pending', summary?.pending],
          ['Approved', summary?.approved],
          ['Rejected', summary?.rejected],
          ['Cancelled', summary?.cancelled],
        ].map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value ?? (summaryError ? '—' : '…')}</strong>
          </article>
        ))}
      </div>
      <p className="source-caption admin-caption">Status totals from the analytics API for the last 30 days.</p>
      {summaryError && <p className="muted admin-inline" role="status">{summaryError}</p>}

      <form className="admin-user-filters admin-booking-filters" onSubmit={applyFilters}>
        <label className="field">Search reference, requester, or email<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Booking reference, requester name, or email" /></label>
        <label className="field">Room ID<input type="number" min="1" value={roomId} onChange={(event) => setRoomId(event.target.value)} placeholder="Optional room ID" /></label>
        <label className="field">From<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
        <label className="field">To<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
        <label className="field">Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setLoading(true) }}><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select></label>
        <button className="button button-primary" type="submit">Apply filters</button>
      </form>

      <section className="admin-table-card">
        {loading ? (
          <LoadingPanel text="Loading bookings..." />
        ) : error ? (
          <p className="inline-message admin-inline" role="alert">{error}</p>
        ) : (
          <div className="admin-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Reference / Requester</th>
                  <th>Room, building &amp; purpose</th>
                  <th>Date and time</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 && (
                  <tr><td colSpan="5" className="muted">No bookings found.</td></tr>
                )}
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>{bookingReference(booking)}</strong>
                      <small>{booking.user?.name || '—'}{booking.user?.campus_id ? ` · ${booking.user.campus_id}` : ''}</small>
                    </td>
                    <td>
                      {booking.room?.name || '—'}
                      <small>{booking.room?.building || 'Building not specified'}{booking.room?.floor != null ? ` · Floor ${booking.room.floor}` : ''}</small>
                      <small>{booking.purpose || 'Purpose not provided'} · {booking.attendees} people</small>
                    </td>
                    <td>
                      {formatDate(booking.start_at)}
                      <small>{formatTime(booking.start_at)}–{formatTime(booking.end_at)}</small>
                    </td>
                    <td>
                      <span className={`status-pill status-${booking.status}`}>{capitalize(booking.status)}</span>
                      {booking.rejection_reason && <small>{booking.rejection_reason}</small>}
                    </td>
                    <td>
                      {booking.status === 'pending' ? (
                        <div className="table-actions">
                          <button type="button" onClick={() => setSelectedBooking(booking)}>View</button>
                          <button type="button" disabled={busyId === booking.id} onClick={() => decide(booking, { status: 'approved' })}>
                            Approve
                          </button>
                          <button type="button" className="danger-action" disabled={busyId === booking.id} onClick={() => setRejecting(booking)}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <div className="table-actions">
                          <button type="button" onClick={() => setSelectedBooking(booking)}>View</button>
                          <span className="muted">Processed</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {message && <p className="inline-message admin-inline" role="status">{message}</p>}

        {!loading && !error && meta.last_page > 1 && (
          <nav className="pagination" aria-label="Pagination">
            <button className="button button-outline" type="button" disabled={page <= 1} onClick={() => { setPage((current) => current - 1); setLoading(true) }}>← Previous</button>
            <span>Page <strong>{meta.current_page}</strong> of {meta.last_page}</span>
            <button className="button button-outline" type="button" disabled={page >= meta.last_page} onClick={() => { setPage((current) => current + 1); setLoading(true) }}>Next →</button>
          </nav>
        )}
        <p className="source-caption admin-caption">
          The server re-checks time conflicts before an approval is saved.
        </p>
      </section>

      {rejecting && (
        <RejectDialog
          booking={rejecting}
          busy={busyId === rejecting.id}
          onCancel={() => setRejecting(null)}
          onConfirm={(rejection_reason) => decide(rejecting, { status: 'rejected', rejection_reason })}
        />
      )}
      {selectedBooking && (
        <BookingDetailDialog
          booking={selectedBooking}
          busy={busyId === selectedBooking.id}
          onClose={() => setSelectedBooking(null)}
          onApprove={async () => {
            const saved = await decide(selectedBooking, { status: 'approved' })
            if (saved) setSelectedBooking(null)
          }}
          onReject={() => { setRejecting(selectedBooking); setSelectedBooking(null) }}
        />
      )}
    </main>
  )
}

export {
  AdminDashboard,
  BookingManagement,
  FacilityManagement,
  RoomEditor,
  RoomManagement,
}
