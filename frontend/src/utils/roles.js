// Helper kecil agar pengecekan admin konsisten di seluruh aplikasi.
export function isAdminUser(user) {
  if (!user) return false
  const roles = Array.isArray(user.roles) ? user.roles : []
  return roles.some((role) => (typeof role === 'string' ? role : role?.name) === 'admin') || user.role === 'admin'
}
