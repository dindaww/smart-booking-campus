import { useEffect, useState } from 'react'
import useAuth from '../../hooks/useAuth'
import { getAdminUsers, updateAdminUserStatus } from '../../services/adminService'
import { getApiErrorMessage } from '../../services/bookingService'

const ROLE_OPTIONS = ['user', 'admin']
const USER_STATUSES = ['active', 'suspended']
const USER_STATUS_FILTERS = ['pending', ...USER_STATUSES]

function AdminUserRow({ user, currentUserId, busy, onSaveStatus }) {
  const [status, setStatus] = useState(user.status)
  const isSelf = String(user.id) === String(currentUserId)

  return (
    <tr>
      <td><strong>{user.name}</strong><small>{user.campus_id || user.email}</small></td>
      <td>{user.email}</td>
      <td>
        <div className="admin-user-edit-cell">
          <select aria-label={`Status for ${user.name}`} value={status} disabled={isSelf || busy} onChange={(event) => setStatus(event.target.value)}>
            {!USER_STATUSES.includes(user.status) && <option value={user.status} disabled>{user.status}</option>}
            {USER_STATUSES.map((value) => <option value={value} key={value}>{value}</option>)}
          </select>
          <button type="button" disabled={isSelf || busy || status === user.status} onClick={() => onSaveStatus(user, status)}>Save</button>
          {isSelf && <small>Your own admin status is locked.</small>}
        </div>
      </td>
      <td>{user.roles?.length ? user.roles.join(', ') : '—'}</td>
    </tr>
  )
}

function AdminUsers() {
  const { user: currentUser } = useAuth()
  const [filters, setFilters] = useState({ q: '', status: '', role: '' })
  const [appliedFilters, setAppliedFilters] = useState({ q: '', status: '', role: '' })
  const [usersResult, setUsersResult] = useState(null)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let active = true
    getAdminUsers({ q: appliedFilters.q.trim() || undefined, status: appliedFilters.status || undefined, role: appliedFilters.role || undefined, page, per_page: 15 })
      .then((result) => {
        if (!active) return
        setUsersResult(result)
        setError('')
      })
      .catch((requestError) => { if (active) setError(getApiErrorMessage(requestError, 'Could not load users.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [appliedFilters, page, reloadKey])

  const saveStatus = async (target, status) => {
    if (!window.confirm(`Change ${target.name}'s status to ${status}?`)) return
    setBusyId(target.id)
    setError('')
    setMessage('')
    try {
      await updateAdminUserStatus(target.id, status)
      setMessage(`${target.name}'s status was updated.`)
      setLoading(true)
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not update user status.'))
    } finally {
      setBusyId(null)
    }
  }

  const submitFilters = (event) => {
    event.preventDefault()
    setPage(1)
    setLoading(true)
    setAppliedFilters(filters)
  }
  const users = usersResult?.data || []
  const meta = usersResult?.meta || { current_page: 1, last_page: 1, total: 0 }

  return <main className="admin-content">
    <div className="admin-page-heading"><div><p className="eyebrow">ACCESS CONTROL</p><h1>User Management</h1><p className="muted">Manage account status and review assigned roles.</p></div></div>
    <form className="admin-user-filters" onSubmit={submitFilters}>
      <label className="field">Search users<input value={filters.q} onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))} placeholder="Name, email, or campus ID" /></label>
      <label className="field">Status<select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option>{USER_STATUS_FILTERS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="field">Role<select value={filters.role} onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value }))}><option value="">All roles</option>{ROLE_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <button className="button button-primary" type="submit">Apply filters</button>
    </form>

    <section className="admin-table-card">
      <div className="admin-card-heading"><div><h2>Users</h2><p>{meta.total} accounts</p></div></div>
      {error && <p className="inline-message admin-inline" role="alert">{error}</p>}
      {message && <p className="inline-message admin-inline" role="status">{message}</p>}
      {loading ? <p className="muted admin-inline">Loading users…</p> : !error && <div className="admin-table-scroll"><table>
        <thead><tr><th>Name / campus ID</th><th>Email</th><th>Account status</th><th>Roles</th></tr></thead>
        <tbody>{users.length === 0 ? <tr><td colSpan="4" className="muted">No users match these filters.</td></tr> : users.map((target) => <AdminUserRow key={`${target.id}-${target.status}`} user={target} currentUserId={currentUser?.id} busy={busyId === target.id} onSaveStatus={saveStatus} />)}</tbody>
      </table></div>}
      {!loading && !error && meta.last_page > 1 && <nav className="pagination" aria-label="User pages">
        <button className="button button-outline" type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>← Previous</button>
        <span>Page <strong>{meta.current_page}</strong> of {meta.last_page}</span>
        <button className="button button-outline" type="button" disabled={page >= meta.last_page} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next →</button>
      </nav>}
    </section>
  </main>
}

export default AdminUsers
