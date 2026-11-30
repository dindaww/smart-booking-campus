import { useEffect } from 'react'

const DEFAULT_IMAGE = '/images/undiksha-logo.png'

function upsertMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function absoluteImageUrl(image) {
  try {
    return new URL(image || DEFAULT_IMAGE, window.location.origin).href
  } catch {
    return new URL(DEFAULT_IMAGE, window.location.origin).href
  }
}

// Updates the existing head tags in place so SPA navigation never creates duplicates.
function PageMetadata({ title, description, image = DEFAULT_IMAGE }) {
  useEffect(() => {
    const pageTitle = title || 'Smart Campus | Room Booking'
    const pageDescription = description || 'Find and request rooms at Universitas Pendidikan Ganesha.'
    document.title = pageTitle
    upsertMeta('name', 'description', pageDescription)
    upsertMeta('property', 'og:title', pageTitle)
    upsertMeta('property', 'og:description', pageDescription)
    upsertMeta('property', 'og:image', absoluteImageUrl(image))
  }, [title, description, image])

  return null
}

export default PageMetadata
