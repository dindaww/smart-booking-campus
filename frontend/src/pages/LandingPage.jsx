import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getRoomCategories } from '../services/roomService'
import { getCampusDateKey } from '../utils/campusTime'
import useAuth from '../hooks/useAuth'

const roomCategoryPhoto = (categoryName = '') => {
  const name = categoryName.toLowerCase()
  const photoByType = [
    { matches: ['computer', 'informatics', 'it lab'], src: 'https://images.unsplash.com/photo-1719159381981-1327b22aff9b?auto=format&fit=crop&w=1200&q=85' },
    { matches: ['lecture', 'classroom', 'class room', 'auditorium'], src: 'https://images.unsplash.com/photo-1758270704587-43339a801396?auto=format&fit=crop&w=1200&q=85' },
    { matches: ['discussion', 'study', 'seminar'], src: 'https://images.unsplash.com/photo-1758270704787-615782711641?auto=format&fit=crop&w=1200&q=85' },
    { matches: ['laboratory', 'laboratories', 'science', 'research lab', ' lab'], src: 'https://images.unsplash.com/photo-1766297247924-6638d54e7c89?auto=format&fit=crop&w=1200&q=85' },
    { matches: ['meeting', 'conference', 'boardroom'], src: 'https://images.unsplash.com/photo-1703355685952-03ed19f70f51?auto=format&fit=crop&w=1200&q=85' },
  ]
  return photoByType.find(({ matches }) => matches.some((term) => name.includes(term)))?.src
    || 'https://images.unsplash.com/photo-1703355685952-03ed19f70f51?auto=format&fit=crop&w=1200&q=85'
}

function LandingPage({ onLoginClick }) {
  const categoryRail = useRef(null)
  const navigate = useNavigate()
  const { user } = useAuth()
  const [roomCategoryOptions, setRoomCategoryOptions] = useState([])
  const [roomType, setRoomType] = useState('')
  const [bookingDate, setBookingDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [searchError, setSearchError] = useState('')

  useEffect(() => {
    let active = true
    getRoomCategories()
      .then((result) => { if (active) setRoomCategoryOptions(result.data || []) })
      .catch(() => { if (active) setRoomCategoryOptions([]) })
    return () => { active = false }
  }, [])

  const handleRoomSearch = (event) => {
    event.preventDefault()
    setSearchError('')
    const hasScheduleValue = bookingDate || startTime || endTime
    if (hasScheduleValue && !(bookingDate && startTime && endTime && endTime > startTime)) {
      setSearchError('Choose a date, start time, and a later end time, or clear all schedule fields.')
      return
    }
    if (bookingDate && new Date(`${bookingDate}T${startTime}:00+08:00`) <= new Date()) {
      setSearchError('Choose a future booking time.')
      return
    }

    const params = new URLSearchParams()
    if (roomType) params.set('category', roomType)
    if (bookingDate) {
      params.set('date', bookingDate)
      params.set('start', startTime)
      params.set('end', endTime)
    }
    navigate(`/rooms${params.size ? `?${params.toString()}` : ''}`)
  }

  const handleStartBooking = () => {
    if (user) navigate('/rooms')
    else onLoginClick?.()
  }

  const fieldClass =
    'mt-2 w-full rounded-xl bg-[#f3f6fb] px-4 py-3.5 text-sm text-[#183b70] outline-none transition focus:bg-[#edf1ff] focus:ring-2 focus:ring-[#7180f1]/25'

  return (
    <main className="overflow-hidden bg-[#f7f9fd]">

      {/* HERO */}
      <section className="relative min-h-[570px] bg-[#0a3981]">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('/images/gedung-undiksha.jpg')",
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#092f6e]/90 via-[#0a3981]/65 to-[#0a3981]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#082e68]/45 via-transparent to-transparent" />

        <div className="relative mx-auto flex min-h-[570px] max-w-[1200px] items-center px-5 pb-28 pt-16 sm:px-8">
          <div className="max-w-[680px] text-white">

            <p className="mb-6 text-xs font-semibold uppercase tracking-[0.22em] text-blue-100">
              Universitas Pendidikan Ganesha
            </p>

            <h1 className="text-4xl font-bold leading-[1.15] tracking-tight sm:text-5xl md:text-[58px]">
              Find the right space
              <span className="block text-[#c9e5ff]">
                for every idea.
              </span>
            </h1>

            <p className="mt-6 max-w-[530px] text-sm leading-7 text-white/85 sm:text-base">
              Discover and reserve campus rooms easily. Find the
              perfect space for learning, collaboration, and creativity.
            </p>
          </div>
        </div>
      </section>

      {/* FLOATING BOOKING SEARCH */}
      <section
        id="booking-search"
        className="relative z-10 mx-auto -mt-[82px] max-w-[1200px] px-5 sm:px-8"
      >
        <div className="rounded-[22px] bg-white p-5 shadow-[0_14px_45px_rgba(28,55,100,0.12)] sm:p-7">

          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5969e9]">
              Room Reservation
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#173b70] sm:text-2xl">
              Where would you like to study?
            </h2>
          </div>

          <form onSubmit={handleRoomSearch} className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr_1fr_auto] lg:items-end">

            <div>
              <label className="text-xs font-semibold text-slate-500">
                Room Type
              </label>
              <select className={fieldClass} value={roomType} onChange={(event) => setRoomType(event.target.value)}>
                <option value="">All Room Types</option>
                {roomCategoryOptions.map((category) => <option key={category.id} value={category.slug || category.id}>{category.name}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">
                Booking Date
              </label>
              <input
                type="date"
                className={fieldClass}
                min={getCampusDateKey()}
                value={bookingDate}
                onChange={(event) => setBookingDate(event.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">
                Start Time
              </label>
              <input
                type="time"
                className={fieldClass}
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">
                End Time
              </label>
              <input
                type="time"
                className={fieldClass}
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </div>

            <button
              type="submit"
              className="mt-2 rounded-xl bg-[#5969e9] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#5969e9]/20 transition hover:bg-[#4657d5] lg:mt-0"
            >
              Search Rooms
              <span className="ml-2">→</span>
            </button>

          </form>
          {searchError && <p className="inline-message" role="alert">{searchError}</p>}
        </div>
      </section>

      {/* ROOM CATEGORY CAROUSEL · BookCabin visual reference */}
      <section className="campus-category-section">
        <div className="campus-category-heading">
          <div>
            <p className="eyebrow">EXPLORE SPACES</p>
            <h2>Explore campus spaces</h2>
            <p>Find the right space for every activity.</p>
          </div>
          <div className="category-arrows" aria-label="Room category navigation">
            <button
              type="button"
              aria-label="Previous categories"
              onClick={() =>
                categoryRail.current?.scrollBy({
                  left: -280,
                  behavior: 'smooth',
                })
              }
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next categories"
              onClick={() =>
                categoryRail.current?.scrollBy({
                  left: 280,
                  behavior: 'smooth',
                })
              }
            >
              ›
            </button>
          </div>
        </div>
        <div className="campus-category-rail" ref={categoryRail}>
          {roomCategoryOptions.map((category) => (
            <Link key={category.id} to={`/rooms?category=${encodeURIComponent(category.slug || category.id)}`} className="campus-category-card">
              <div className="campus-category-image">
                <img
                  src={category.image_url || roomCategoryPhoto(category.name)}
                  loading="lazy"
                  decoding="async"
                  alt={category.name}
                  onError={(event) => {
                    event.currentTarget.onerror = null
                    event.currentTarget.src = roomCategoryPhoto(category.name)
                  }}
                />
                <span className="category-overlay-label">Room category</span>
                <span className="category-name-overlay">{category.name}</span>
              </div>
              <span className="category-start-label">Explore spaces</span>
              <strong className="category-title">{category.name}</strong>
              <span className="category-description">Browse rooms in this category.</span>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="how-it-works-section">
        <div className="how-it-works-inner">
          <p className="eyebrow">A SIMPLE PROCESS</p>
          <h2>How It Works</h2>
          <p className="how-it-works-lead">Plan your campus activity and send a room request in a few clear steps.</p>
          <div className="how-steps">
            {[
              ['01', 'Find Your Room', 'Browse room types and review room details.'],
              ['02', 'Select Date & Time', 'Choose a schedule that fits your activity.'],
              ['03', 'Submit Your Booking', 'Enter your details and booking purpose.'],
              ['04', 'Get Booking Confirmation', 'Track the request status after it is reviewed.'],
            ].map(([number, title, description]) => (
              <article className="how-step" key={number}>
                <span>{number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section id="why-choose-us" className="bg-[#edf2fb]">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 sm:px-8 md:grid-cols-2">

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5969e9]">
              Why Smart Campus Booking?
            </p>

            <h2 className="mt-3 max-w-lg text-3xl font-bold leading-tight tracking-tight text-[#173b70] sm:text-4xl">
              A smarter way to use campus spaces.
            </h2>

            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-600">
              Make room reservations easier with a centralized
              platform designed for the campus community.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                [
                  '⌂',
                  'Easy Room Booking',
                  'Send a room request through a clear, guided form.',
                ],
                [
                  '◷',
                  'Room Availability',
                  'Review room schedules before making a request.',
                ],
                [
                  '✓',
                  'Simple Booking Management',
                  'Keep booking details and request status together.',
                ],
                [
                  '↗',
                  'Efficient Space Use',
                  'Make campus room information easier to access.',
                ],
              ].map(([icon, title, description]) => (
                <div
                  key={title}
                  className="rounded-xl border border-[#dce5f2] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  <span className="mb-3 grid h-9 w-9 place-items-center rounded-lg bg-[#edf2fb] text-lg font-bold text-[#5969e9]">
                    {icon}
                  </span>

                  <h3 className="text-sm font-bold text-[#173b70]">{title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{description}</p>
                </div>
              ))}
            </div>

            <button
              onClick={handleStartBooking}
              className="mt-9 rounded-xl bg-[#5969e9] px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-[#4657d5]"
            >
              Start Booking →
            </button>
          </div>

          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1000"
              alt="Modern campus workspace"
              className="h-[340px] w-full rounded-[22px] object-cover shadow-xl md:h-[470px]"
            />
          </div>

        </div>
      </section>

      <section className="about-preview-section">
        <div>
          <p className="eyebrow">SMART CAMPUS BOOKING</p>
          <h2>A clearer way to access campus spaces.</h2>
          <p>
            Learn about the purpose behind the platform and the university
            community it serves.
          </p>
        </div>
        <Link className="button button-outline" to="/about">
          Learn More <span>→</span>
        </Link>
      </section>

      <section className="faq-section">
        <div className="faq-heading">
          <p className="eyebrow">HELP & INFORMATION</p>
          <h2>Frequently Asked Questions</h2>
        </div>
        <div className="faq-list">
          <details>
            <summary>How do I book a room?</summary>
            <p>
              Browse rooms, open a room’s details, select a schedule, and complete the request form with your activity and requirement document. Your request is saved and sent to an administrator for review.
            </p>
          </details>
          <details>
            <summary>How can I check room availability?</summary>
            <p>
              Open the Dashboard calendar or a room’s detail page to see which time slots are free, on hold, or booked. The server checks the schedule again when you submit a request.
            </p>
          </details>
          <details>
            <summary>How do I track my booking status?</summary>
            <p>
              Use My Bookings to follow your requests. You will also get a notification when an administrator approves or rejects a request.
            </p>
          </details>
          <details>
            <summary>Can I cancel a booking?</summary>
            <p>
              Yes. A request that is still pending can be cancelled from its detail page in My Bookings.
            </p>
          </details>
          <details>
            <summary>Who can use this platform?</summary>
            <p>
              The platform is intended for the campus community. Account access
              rules depend on the university’s policy and the authentication
              integration.
            </p>
          </details>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="landing-final-cta">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5969e9]">
          Smart Campus Booking
        </p>
        <h2 className="mx-auto mt-3 max-w-xl text-2xl font-bold text-[#173b70] sm:text-3xl">
          Ready to Book Your Campus Space?
        </h2>
        <p>Find the perfect space for your next class, meeting, or campus activity.</p>
        <Link to="/rooms" className="button button-outline">
          Explore Rooms
        </Link>
      </section>

    </main>
  )
}

export default LandingPage
