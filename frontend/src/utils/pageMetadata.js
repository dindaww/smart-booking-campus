const SITE_NAME = 'Smart Campus'

const createMetadata = (title, description) => ({
  title: `${title} | ${SITE_NAME}`,
  description,
})

// Halaman dengan URL tetap
const STATIC_ROUTES = {
  // Umum
  '/': createMetadata('Home', 'Discover and book learning, meeting, and laboratory rooms at Universitas Pendidikan Ganesha.'),
  '/about': createMetadata('About', 'Learn about Smart Campus room booking and how it helps the Undiksha community find campus spaces.'),
  '/rooms': createMetadata('Room Listing', 'Browse campus rooms by building, capacity, category, facilities, and availability.'),

  // Autentikasi
  '/login': createMetadata('Login', 'Sign in to manage campus room bookings and your Smart Campus account.'),
  '/register': createMetadata('Register', 'Create an account to find and request campus rooms.'),
  '/reset-password': createMetadata('Reset Password', 'Reset your Smart Campus account password.'),

  // Pengguna
  '/dashboard': createMetadata('Dashboard', 'Review your room bookings, upcoming activity, and campus room availability.'),
  '/booking/confirmation': createMetadata('Booking Confirmation', 'Review the result and details of your room booking request.'),
  '/bookings': createMetadata('Booking History', 'Review your past and upcoming campus room booking requests and their status.'),
  '/profile': createMetadata('Profile', 'View and update your Smart Campus account profile.'),
  '/ai-recommendation': createMetadata('Room Recommendations', 'Find campus rooms that match your attendee count, schedule, and facility requirements.'),

  // Admin
  '/admin': createMetadata('Admin Dashboard', 'Review room booking activity and manage the Smart Campus workspace.'),
  '/admin/rooms': createMetadata('Room Management', 'Manage campus room details, facilities, and operating status.'),
  '/admin/rooms/new': createMetadata('Room Editor', 'Create or edit campus room information.'),
  '/admin/bookings': createMetadata('Booking Management', 'Review booking requests and manage pending booking decisions.'),
  '/admin/facilities': createMetadata('Facility Management', 'Manage the facilities available for campus rooms.'),
  '/admin/users': createMetadata('User Management', 'Manage Smart Campus user account status and assigned roles.'),
  '/admin/analytics': createMetadata('Analytics', 'Review booking statistics and room utilization for the selected period.'),
}

// Halaman dengan URL dinamis (memakai ID)
const DYNAMIC_ROUTES = [
  {
    pattern: /^\/rooms\/[^/]+$/,
    metadata: createMetadata('Room Details', 'View room information, facilities, and booking availability at Universitas Pendidikan Ganesha.'),
  },
  {
    pattern: /^\/booking\/new\/[^/]+$/,
    metadata: createMetadata('Request a Booking', 'Complete a room booking request for your selected campus space.'),
  },
  {
    pattern: /^\/bookings\/[^/]+$/,
    metadata: createMetadata('Booking Details', 'View the schedule, room, and current status of a campus room booking.'),
  },
  {
    pattern: /^\/admin\/rooms\/[^/]+\/edit$/,
    metadata: STATIC_ROUTES['/admin/rooms/new'],
  },
]

const NOT_FOUND = createMetadata('Page Not Found', 'The requested Smart Campus page could not be found.')

export function getRouteMetadata(pathname) {
  return (
    STATIC_ROUTES[pathname] ??
    DYNAMIC_ROUTES.find(({ pattern }) => pattern.test(pathname))?.metadata ??
    NOT_FOUND
  )
}