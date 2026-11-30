import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="site-footer site-footer-expanded">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-brand-lockup">
            <img src="/images/undiksha-logo.png" alt="" />
            <span>
              <strong>Smart Campus Booking</strong>
              <small>Universitas Pendidikan Ganesha</small>
            </span>
          </Link>
          <p>A clearer way to find and request campus spaces.</p>
        </div>

        <div className="footer-links">
          <strong>Quick Links</strong>
          <Link to="/about">About</Link>
          <Link to="/rooms">Rooms</Link>
          <Link to="/bookings">My Bookings</Link>
        </div>

        <div className="footer-links">
          <strong>Support</strong>
          <a href="https://undiksha.ac.id/en/" target="_blank" rel="noreferrer">
            Undiksha Official Website ↗
          </a>
          <span>Room booking support through campus services</span>
        </div>
      </div>
      <p className="footer-copyright">
        © 2026 Smart Campus Room Booking · Universitas Pendidikan Ganesha
      </p>
    </footer>
  )
}

export default Footer
