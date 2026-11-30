import { Link } from 'react-router-dom'

const platformValues = [
  {
    icon: '◎',
    title: 'Accessibility',
    description: 'Make campus spaces and their information easier to reach.',
  },
  {
    icon: '↗',
    title: 'Efficiency',
    description: 'Help people find and request the right room with fewer steps.',
  },
  {
    icon: '◷',
    title: 'Transparency',
    description: 'Present room details, schedules, and request status clearly.',
  },
  {
    icon: '✦',
    title: 'Innovation',
    description: 'Support a more connected campus experience through digital tools.',
  },
]

const platformMissions = [
  'Simplify campus facility reservation processes.',
  'Improve accessibility to campus facilities.',
  'Support efficient room management.',
  'Enhance the digital campus experience.',
]

function AboutPage() {
  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-hero-inner">
          <p className="eyebrow">ABOUT THE PLATFORM</p>
          <h1>About Smart Campus Booking</h1>
          <p>
            Smart Campus Booking is a digital platform designed to simplify
            campus room reservations and improve the management of university
            facilities.
          </p>
        </div>
      </section>

      <div className="about-content">
        <section className="about-intro about-card">
          <div className="about-icon" aria-hidden="true">
            ⌂
          </div>
          <div>
            <p className="eyebrow">WHY IT EXISTS</p>
            <h2>Making campus spaces easier to use</h2>
            <p>
              Finding a suitable room can involve checking several details,
              including room type, facilities, capacity, and schedule. Smart
              Campus Booking brings those details into one place so campus
              users can make informed room requests and administrators can
              manage reservations more clearly.
            </p>
          </div>
        </section>

        <section className="about-university">
          <div className="about-university-copy">
            <p className="eyebrow">OUR UNIVERSITY</p>
            <h2>About Undiksha</h2>
            <p>
              Universitas Pendidikan Ganesha (Undiksha) is a public higher
              education institution located in Singaraja, Bali. It provides the
              university community in which this room booking platform is
              intended to be used.
            </p>
            <p>
              Undiksha’s university status was established on 11 May 2006. Learn
              more about the institution through its official profile.
            </p>
            <a
              className="text-link"
              href="https://undiksha.ac.id/en/about-undiksha/"
              target="_blank"
              rel="noreferrer"
            >
              Visit the official Undiksha profile ↗
            </a>
          </div>
          <div className="about-university-mark">
            <img
              src="/images/undiksha-logo.png"
              alt="Universitas Pendidikan Ganesha emblem"
            />
          </div>
        </section>

        <section className="about-vision">
          <p className="eyebrow">OUR VISION</p>
          <h2>Our Vision</h2>
          <p>
            To create a more organized, accessible, and efficient campus
            environment through digital innovation.
          </p>
        </section>

        <section className="about-mission">
          <div>
            <p className="eyebrow">OUR MISSION</p>
            <h2>Our Mission</h2>
            <p>
              We aim to make campus facility access clearer and room management
              more straightforward.
            </p>
          </div>
          <ul>
            {platformMissions.map((mission) => (
              <li key={mission}>{mission}</li>
            ))}
          </ul>
        </section>

        <section className="about-values">
          <div className="section-heading">
            <div>
              <p className="eyebrow">WHAT GUIDES US</p>
              <h2>Our Values</h2>
            </div>
          </div>
          <div className="about-value-grid">
            {platformValues.map((value) => (
              <article className="about-value-card" key={value.title}>
                <span aria-hidden="true">{value.icon}</span>
                <h3>{value.title}</h3>
                <p>{value.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about-purpose">
          <div>
            <p className="eyebrow">PLATFORM PURPOSE</p>
            <h2>Supporting a more connected campus</h2>
          </div>
          <p>
            By bringing room information and booking requests together, Smart
            Campus Booking supports the digital management of campus facilities.
            It is designed to help users review available information and submit
            room requests through a clearer process.
          </p>
        </section>

        <section className="about-cta">
          <div>
            <h2>Explore campus spaces</h2>
            <p>See the room categories and details available in the current preview.</p>
          </div>
          <Link className="button button-primary" to="/rooms">
            Browse Rooms <span>→</span>
          </Link>
        </section>
      </div>
    </main>
  )
}

export default AboutPage
