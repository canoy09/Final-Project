import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { logout } from '../services/auth.js'
import { getProfile } from '../services/patient.js'
import { useFetch } from '../lib/useFetch.js'
import { LogoutIcon } from '../components/Icons.jsx'
import { capitalizeWords, initial } from '../utils/index.js'
import './auth.css' // brand, alert and field-error styles are shared with the login pages
import './portal.css'

export default function PatientLayout() {
  const navigate = useNavigate()
  const { data: profile } = useFetch('profile', getProfile)

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="portal">
      <header className="portal-header">
        <div className="portal-bar">
          <div className="brand brand-sm">
            <div className="brand-mark" aria-hidden="true">M</div>
            <div>
              <h2 className="brand-name">Moral-Macatangay <span className="nowrap">OB-GYN Clinic</span></h2>
              <p className="brand-place">CALACA, BATANGAS</p>
            </div>
          </div>

          <nav className="portal-nav" aria-label="Patient portal">
            <NavLink to="/dashboard">Home</NavLink>
            <NavLink to="/book">Book appointment</NavLink>
            <NavLink to="/schedule">My schedule</NavLink>
          </nav>

          <div className="portal-user">
            {profile && (
              <>
                <span className="avatar" aria-hidden="true">{initial(profile.firstName)}</span>
                <div className="user-meta">
                  <span className="user-name">{capitalizeWords(`${profile.firstName} ${profile.lastName}`)}</span>
                  <span className="role-badge">Patient</span>
                </div>
              </>
            )}
            <button type="button" className="logout-btn" onClick={handleLogout}>
              <LogoutIcon /><span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="portal-main">
        <Outlet context={{ profile }} />
      </main>
    </div>
  )
}
