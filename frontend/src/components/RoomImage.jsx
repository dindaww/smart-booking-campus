import { useState } from 'react'

const palettes = [['#d4ebf8', '#1f509a'], ['#e6f0fb', '#0a3981'], ['#f4eadc', '#b66c2e'], ['#e5f1e9', '#39725d']]

function RoomImage({ src, category, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false)
  const categoryName = typeof category === 'string' ? category : category?.name
  const seed = [...(categoryName || 'room')].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const [background, accent] = palettes[seed % palettes.length]

  if (src && !failed) return <img className={className} src={src} alt={alt} onError={() => setFailed(true)} loading="lazy" />

  return <div className={`room-image-fallback ${className}`} role="img" aria-label={`${categoryName || 'Room'} illustration`}>
    <svg viewBox="0 0 640 360" aria-hidden="true" focusable="false" style={{ background }}>
      <rect x="48" y="42" width="544" height="260" rx="18" fill="#fff" opacity=".78" />
      <rect x="80" y="74" width="184" height="116" rx="8" fill={background} />
      <path d="M172 74v116M80 132h184" stroke={accent} strokeWidth="7" opacity=".55" />
      <rect x="303" y="102" width="230" height="14" rx="7" fill={accent} opacity=".3" />
      <rect x="303" y="130" width="192" height="10" rx="5" fill={accent} opacity=".2" />
      <path d="M98 236h444M154 190v46m330-46v46" stroke={accent} strokeWidth="12" strokeLinecap="round" />
      <rect x="184" y="211" width="104" height="24" rx="8" fill={accent} opacity=".82" />
      <rect x="337" y="211" width="104" height="24" rx="8" fill={accent} opacity=".58" />
      <text x="320" y="334" textAnchor="middle" fill={accent} fontSize="20" fontFamily="Inter, sans-serif">{categoryName || 'Campus room'}</text>
    </svg>
  </div>
}

export default RoomImage
