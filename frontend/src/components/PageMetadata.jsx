import { useEffect } from 'react'
import { siteMetadata } from '../seo/metadata'

function upsertTag(selector, tagName, attributes) {
  let element = document.head.querySelector(selector)
  if (!element) {
    element = document.createElement(tagName)
    document.head.appendChild(element)
  }
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value))
  return element
}

const setMeta = (attribute, key, content) =>
  upsertTag(`meta[${attribute}="${key}"]`, 'meta', { [attribute]: key, content })

const removeTag = (selector) => document.head.querySelector(selector)?.remove()

function absoluteUrl(path, siteUrl) {
  try {
    return new URL(path, siteUrl).href
  } catch {
    return new URL(siteMetadata.image, siteUrl).href
  }
}

// Updates the existing head tags in place so SPA navigation never creates duplicates.
function PageMetadata({
  title = siteMetadata.title,
  description = siteMetadata.description,
  image = siteMetadata.image,
  path = '/',
  noIndex = false,
  jsonLd,
}) {
  const siteUrl = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/+$/, '')
  // Disimpan sebagai string agar effect hanya jalan ulang saat isinya benar-benar berubah.
  const structuredData = jsonLd ? JSON.stringify(jsonLd(siteUrl)) : ''

  useEffect(() => {
    const pageUrl = absoluteUrl(path, siteUrl)
    const imageUrl = absoluteUrl(image, siteUrl)

    document.title = title
    setMeta('name', 'description', description)
    setMeta('name', 'keywords', siteMetadata.keywords.join(', '))
    setMeta('name', 'author', siteMetadata.author)
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow')

    // Open Graph (WhatsApp, Facebook, dll.)
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:site_name', siteMetadata.siteName)
    setMeta('property', 'og:locale', siteMetadata.locale)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', pageUrl)
    setMeta('property', 'og:image', imageUrl)

    // Twitter / X
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', imageUrl)

    if (noIndex) removeTag('link[rel="canonical"]')
    else upsertTag('link[rel="canonical"]', 'link', { rel: 'canonical', href: pageUrl })

    if (structuredData) {
      upsertTag('script#structured-data', 'script', { id: 'structured-data', type: 'application/ld+json' })
        .textContent = structuredData
    } else {
      removeTag('script#structured-data')
    }
  }, [title, description, image, path, noIndex, structuredData, siteUrl])

  return null
}

export default PageMetadata
