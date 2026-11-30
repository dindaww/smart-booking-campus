export function getRouteMetadata(pathname) {
  if (pathname === '/') return { title: 'Home | Smart Campus', description: 'Discover and book learning, meeting, and laboratory rooms at Universitas Pendidikan Ganesha.' }
  if (pathname === '/about') return { title: 'About | Smart Campus', description: 'Learn about Smart Campus room booking and how it helps the Undiksha community find campus spaces.' }
  if (pathname === '/dashboard') return { title: 'Dashboard | Smart Campus', description: 'Review your room bookings, upcoming activity, and campus room availability.' }
  if (pathname === '/rooms') return { title: 'Room Listing | Smart Campus', description: 'Browse campus rooms by building, capacity, category, facilities, and availability.' }
  if (/^\/rooms\/[^/]+$/.test(pathname)) return { title: 'Room Details | Smart Campus', description: 'View room information, facilities, and booking availability at Universitas Pendidikan Ganesha.' }
  if (/^\/booking\/new\/[^/]+$/.test(pathname)) return { title: 'Request a Booking | Smart Campus', description: 'Complete a room booking request for your selected campus space.' }
  if (pathname === '/booking/confirmation') return { title: 'Booking Confirmation | Smart Campus', description: 'Review the result and details of your room booking request.' }
  if (pathname === '/bookings') return { title: 'Booking History | Smart Campus', description: 'Review your past and upcoming campus room booking requests and their status.' }
  if (/^\/bookings\/[^/]+$/.test(pathname)) return { title: 'Booking Details | Smart Campus', description: 'View the schedule, room, and current status of a campus room booking.' }
  if (pathname === '/profile') return { title: 'Profile | Smart Campus', description: 'View and update your Smart Campus account profile.' }
  if (pathname === '/ai-recommendation') return { title: 'Room Recommendations | Smart Campus', description: 'Find campus rooms that match your attendee count, schedule, and facility requirements.' }
  if (pathname === '/login') return { title: 'Login | Smart Campus', description: 'Sign in to manage campus room bookings and your Smart Campus account.' }
  if (pathname === '/register') return { title: 'Register | Smart Campus', description: 'Create an account to find and request campus rooms.' }
  if (pathname === '/reset-password') return { title: 'Reset Password | Smart Campus', description: 'Reset your Smart Campus account password.' }
  if (pathname === '/admin') return { title: 'Admin Dashboard | Smart Campus', description: 'Review room booking activity and manage the Smart Campus workspace.' }
  if (pathname === '/admin/rooms') return { title: 'Room Management | Smart Campus', description: 'Manage campus room details, facilities, and operating status.' }
  if (pathname === '/admin/rooms/new' || /^\/admin\/rooms\/[^/]+\/edit$/.test(pathname)) return { title: 'Room Editor | Smart Campus', description: 'Create or edit campus room information.' }
  if (pathname === '/admin/bookings') return { title: 'Booking Management | Smart Campus', description: 'Review booking requests and manage pending booking decisions.' }
  if (pathname === '/admin/facilities') return { title: 'Facility Management | Smart Campus', description: 'Manage the facilities available for campus rooms.' }
  if (pathname === '/admin/users') return { title: 'User Management | Smart Campus', description: 'Manage Smart Campus user account status and assigned roles.' }
  if (pathname === '/admin/analytics') return { title: 'Analytics | Smart Campus', description: 'Review booking statistics and room utilization for the selected period.' }
  return { title: 'Page Not Found | Smart Campus', description: 'The requested Smart Campus page could not be found.' }
}
