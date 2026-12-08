const configuredHosts = (import.meta.env.VITE_DOCUMENT_ALLOWED_HOSTS || '')
  .split(',')
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean)

export function getSafeDocumentUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return ''

  try {
    const url = new URL(value, window.location.origin)
    const allowedHosts = new Set([window.location.hostname.toLowerCase(), ...configuredHosts])

    if (
      !['http:', 'https:'].includes(url.protocol)
      || url.username
      || url.password
      || !allowedHosts.has(url.hostname.toLowerCase())
    ) {
      return ''
    }

    return url.href
  } catch {
    return ''
  }
}
