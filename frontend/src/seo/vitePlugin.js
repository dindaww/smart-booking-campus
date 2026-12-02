// Memakai metadata.js saat build: mengisi index.html dan membuat robots.txt + sitemap.xml.
import { disallowedPaths, publicPages, siteMetadata } from './metadata.js'

export default function seoPlugin(siteUrl = '') {
  const baseUrl = siteUrl.replace(/\/+$/, '')

  return {
    name: 'smart-campus-seo',

    // Tag awal ini dibaca oleh bot yang tidak menjalankan JavaScript.
    transformIndexHtml() {
      const meta = (attribute, key, content) => ({
        tag: 'meta',
        attrs: { [attribute]: key, content },
        injectTo: 'head',
      })
      const image = `${baseUrl}${siteMetadata.image}`

      return [
        { tag: 'title', children: siteMetadata.title, injectTo: 'head' },
        meta('name', 'description', siteMetadata.description),
        meta('name', 'keywords', siteMetadata.keywords.join(', ')),
        meta('name', 'author', siteMetadata.author),
        meta('name', 'theme-color', siteMetadata.themeColor),
        meta('property', 'og:type', 'website'),
        meta('property', 'og:site_name', siteMetadata.siteName),
        meta('property', 'og:title', siteMetadata.title),
        meta('property', 'og:description', siteMetadata.description),
        meta('property', 'og:image', image),
        meta('name', 'twitter:card', 'summary_large_image'),
      ]
    },

    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', ...disallowedPaths.map((path) => `Disallow: ${path}`)]

      // Sitemap wajib memakai URL lengkap, jadi hanya dibuat jika VITE_SITE_URL diisi.
      if (baseUrl) {
        const urls = Object.keys(publicPages).map((path) => `  <url><loc>${baseUrl}${path}</loc></url>`)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
        })
        robots.push(`Sitemap: ${baseUrl}/sitemap.xml`)
      }

      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` })
    },
  }
}
