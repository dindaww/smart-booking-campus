// Semua metadata SEO website ada di file ini.
// Mau ganti judul, deskripsi, atau gambar share? Cukup ubah di sini.

// ---------------------------------------------------------------- Info situs
export const siteMetadata = {
  siteName: 'Smart Campus',
  title: 'Smart Campus | Room Booking Undiksha',
  description: 'Discover and book learning, meeting, and laboratory rooms at Universitas Pendidikan Ganesha.',
  keywords: ['smart campus', 'room booking', 'peminjaman ruangan', 'Undiksha', 'Universitas Pendidikan Ganesha'],
  author: 'Smart Campus Team',
  organization: 'Universitas Pendidikan Ganesha',
  logo: '/images/undiksha-logo.png',
  image: '/images/gedung-undiksha.jpg', // gambar saat link dibagikan
  locale: 'en_US',
  themeColor: '#0A3981',
}

// -------------------------------------------------------- Metadata per halaman
// Halaman publik boleh muncul di Google.
export const publicPages = {
  '/': {
    title: siteMetadata.title,
    description: siteMetadata.description,
  },
  '/about': {
    title: 'About | Smart Campus',
    description: 'Learn about Smart Campus room booking and how it helps the Undiksha community find campus spaces.',
  },
  '/rooms': {
    title: 'Room Listing | Smart Campus',
    description: 'Browse campus rooms by building, capacity, category, facilities, and availability.',
  },
}

// Halaman pribadi (login, user, admin) otomatis diberi "noindex".
const privatePages = {
  '/login': ['Login', 'Sign in to manage campus room bookings and your Smart Campus account.'],
  '/register': ['Register', 'Create an account to find and request campus rooms.'],
  '/reset-password': ['Reset Password', 'Reset your Smart Campus account password.'],
  '/dashboard': ['Dashboard', 'Review your room bookings, upcoming activity, and campus room availability.'],
  '/booking/confirmation': ['Booking Confirmation', 'Review the result and details of your room booking request.'],
  '/bookings': ['Booking History', 'Review your past and upcoming campus room booking requests and their status.'],
  '/profile': ['Profile', 'View and update your Smart Campus account profile.'],
  '/ai-recommendation': ['Room Recommendations', 'Find campus rooms that match your attendee count, schedule, and facility requirements.'],
  '/admin': ['Admin Dashboard', 'Review room booking activity and manage the Smart Campus workspace.'],
  '/admin/rooms': ['Room Management', 'Manage campus room details, facilities, and operating status.'],
  '/admin/rooms/new': ['Room Editor', 'Create or edit campus room information.'],
  '/admin/facilities': ['Facility Management', 'Manage the facilities available for campus rooms.'],
  '/admin/bookings': ['Booking Management', 'Review booking requests and manage pending booking decisions.'],
  '/admin/users': ['User Management', 'Manage Smart Campus user account status and assigned roles.'],
  '/admin/analytics': ['Analytics', 'Review booking statistics and room utilization for the selected period.'],
}

// Halaman pribadi yang URL-nya memakai ID.
const privatePatterns = [
  [/^\/booking\/new\/[^/]+$/, 'Request a Booking', 'Complete a room booking request for your selected campus space.'],
  [/^\/bookings\/[^/]+$/, 'Booking Details', 'View the schedule, room, and current status of a campus room booking.'],
  [/^\/admin\/rooms\/[^/]+\/edit$/, 'Room Editor', 'Create or edit campus room information.'],
]

// Dipakai untuk membuat robots.txt.
export const disallowedPaths = ['/admin', '/dashboard', '/booking', '/bookings', '/profile', '/ai-recommendation', '/login', '/register', '/reset-password']

const toPrivate = (name, description) => ({
  title: `${name} | ${siteMetadata.siteName}`,
  description,
  noIndex: true,
})

export function getRouteMetadata(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'

  if (publicPages[path]) {
    return { ...publicPages[path], path, jsonLd: path === '/' ? getSiteJsonLd : undefined }
  }

  if (privatePages[path]) return { ...toPrivate(...privatePages[path]), path }

  const match = privatePatterns.find(([pattern]) => pattern.test(path))
  if (match) return { ...toPrivate(match[1], match[2]), path }

  if (/^\/rooms\/[^/]+$/.test(path)) {
    return {
      title: 'Room Details | Smart Campus',
      description: 'View room information, facilities, and booking availability at Universitas Pendidikan Ganesha.',
      path,
    }
  }

  return { ...toPrivate('Page Not Found', 'The requested Smart Campus page could not be found.'), path }
}

// Metadata halaman detail ruangan, diambil dari data ruangan di database.
export function getRoomMetadata(room, roomId) {
  const facilities = (room.facilities || []).map((facility) => facility.name).filter(Boolean)
  const description = [
    `View ${room.name} in ${room.building}. Capacity: ${room.capacity} people.`,
    facilities.length ? `Facilities: ${facilities.join(', ')}.` : '',
    room.description || '',
  ].filter(Boolean).join(' ')

  return {
    title: `${room.name} | Room Details | Smart Campus`,
    description,
    image: room.image_url || siteMetadata.image,
    path: `/rooms/${roomId}`,
    jsonLd: () => ({
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: room.name,
      description,
      address: `${room.building}, ${siteMetadata.organization}`,
      maximumAttendeeCapacity: room.capacity,
      amenityFeature: facilities.map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
    }),
  }
}

// Data terstruktur (JSON-LD) untuk halaman utama.
function getSiteJsonLd(siteUrl) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'EducationalOrganization',
        name: siteMetadata.organization,
        url: `${siteUrl}/`,
        logo: `${siteUrl}${siteMetadata.logo}`,
      },
      {
        '@type': 'WebSite',
        name: siteMetadata.siteName,
        url: `${siteUrl}/`,
        description: siteMetadata.description,
      },
    ],
  }
}
