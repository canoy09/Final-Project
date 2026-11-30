import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ROLES } from '../services/auth'
import { initials } from '../utils/format'
import { linkProps } from '../router'
import '../pages/Schedule.css' // page background + shared styles
import './AppHeader.css'

// Left sidebar shared by every logged-in page (the pages still call it <AppHeader>).
//   current: 'schedule' | 'patients'   highlights that menu item
//
// Desktop: always visible. The round button on its edge collapses it to an icon rail
//          (and remembers your choice).
// Phone / small window: hidden; the menu button in the top bar slides it in over the page.

const STORAGE_KEY = 'obgyne_sidebar_collapsed'
const MOBILE_QUERY = '(max-width: 900px)'

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}
function saveCollapsed(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    /* storage can be blocked: the sidebar still works, it just will not remember */
  }
}

function useIsMobile() {
  return useSyncExternalStore(
    (callback) => {
      const query = window.matchMedia(MOBILE_QUERY)
      query.addEventListener('change', callback)
      return () => query.removeEventListener('change', callback)
    },
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  )
}

const Icon = ({ children }) => (
  <svg className="sb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
const CalendarIcon = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Icon>
)
const RecordsIcon = () => (
  <Icon>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
  </Icon>
)
const LogoutIcon = () => (
  <Icon>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </Icon>
)

export default function AppHeader({ user, onLogout, current }) {
  const isMobile = useIsMobile()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [open, setOpen] = useState(false) // phone drawer
  const [loggingOut, setLoggingOut] = useState(false)
  const menuButton = useRef(null)
  const sidebar = useRef(null)

  const canViewRecords = user.role === 'doctor' // health records are doctor-only
  const drawerOpen = isMobile && open
  const railMode = collapsed && !isMobile

  // The CSS reads this to move the page content next to the sidebar
  useLayoutEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded'
  }, [collapsed])

  // Phone drawer: Esc closes, page behind does not scroll, focus moves in and back out
  useEffect(() => {
    if (!drawerOpen) return undefined
    const button = menuButton.current
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    sidebar.current?.querySelector('a')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      button?.focus()
    }
  }, [drawerOpen])

  function toggleCollapsed() {
    const next = !collapsed
    setCollapsed(next)
    saveCollapsed(next)
  }

  async function handleLogout() {
    setLoggingOut(true)
    await onLogout()
  }

  const item = (key, label, href, icon) => {
    const link = linkProps(href)
    return (
      <li>
        <a
          className={`sb-link ${current === key ? 'active' : ''}`}
          data-label={label}
          aria-current={current === key ? 'page' : undefined}
          {...link}
          onClick={(e) => {
            link.onClick(e)
            setOpen(false)
          }}
        >
          {icon}
          <span className="sb-label">{label}</span>
        </a>
      </li>
    )
  }

  return (
    <>
      {/* Phone top bar with the menu button */}
      <div className="sb-mobilebar">
        <button
          ref={menuButton}
          type="button"
          className="sb-icon-btn"
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar"
          onClick={() => setOpen(true)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <span className="sb-mark sm" aria-hidden="true">M</span>
        <strong className="sb-mobile-title">Moral-Macatangay OB-GYN Clinic</strong>
      </div>

      <div className="sb-backdrop" data-show={drawerOpen} onClick={() => setOpen(false)} aria-hidden="true" />

      <aside
        id="app-sidebar"
        ref={sidebar}
        className="sb"
        aria-label="Sidebar"
        data-collapsed={railMode}
        data-open={drawerOpen}
        inert={isMobile && !drawerOpen}
      >
        <button
          type="button"
          className="sb-toggle"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <div className="sb-head">
          <span className="sb-mark" aria-hidden="true">M</span>
          <div className="sb-brand-text">
            <strong>Moral-Macatangay OB-GYN Clinic</strong>
            <span>CALACA, BATANGAS</span>
          </div>
          <button type="button" className="sb-icon-btn sb-close" aria-label="Close menu" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="sb-nav" aria-label="Main menu">
          <p className="sb-section">Menu</p>
          <ul className="sb-list">
            {item('schedule', 'Schedule', '/schedule', <CalendarIcon />)}
            {canViewRecords && item('patients', 'Patient Records', '/patients', <RecordsIcon />)}
          </ul>
        </nav>

        <div className="sb-foot">
          <div className="sb-user">
            <div className="sb-avatar" aria-hidden="true">{initials(user.name)}</div>
            <div className="sb-user-info">
              <strong>{user.name}</strong>
              <span className="sb-role">{ROLES[user.role]?.label}</span>
            </div>
          </div>
          <button type="button" className="sb-logout" data-label="Log out" onClick={handleLogout} disabled={loggingOut}>
            <LogoutIcon />
            <span className="sb-label">{loggingOut ? 'Logging out…' : 'Log out'}</span>
          </button>
        </div>
      </aside>
    </>
  )
}