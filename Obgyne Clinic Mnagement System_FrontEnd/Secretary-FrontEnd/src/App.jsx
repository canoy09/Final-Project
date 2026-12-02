import { useCallback, useEffect, useState } from 'react'
import './RegisterPatient.css'
import './Medicine.css'
import './glass.css'
import RegisterPatient from './pages/RegisterPatient.jsx'
import MedicinePayment from './pages/MedicinePayment.jsx'
import Inventory from './pages/Inventory.jsx'
import SalesRecords from './pages/SalesRecords.jsx'

const PAGES = [
  { path: 'register', label: 'Register patient', role: 'Patient registration', Page: RegisterPatient },
  { path: 'payment', label: 'Medicine payment', role: 'Medicine payment', Page: MedicinePayment },
  { path: 'inventory', label: 'Inventory', role: 'Medicine inventory', Page: Inventory },
  { path: 'sales', label: 'Sales records', role: 'Sales records', Page: SalesRecords },
]

const fromHash = () => {
  const p = window.location.hash.replace(/^#\/?/, '')
  return PAGES.find((x) => x.path === p) ? p : 'register'
}

export default function App() {
  const [route, setRoute] = useState(fromHash)
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const onHash = () => { setRoute(fromHash()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const notify = useCallback((type, message) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, type, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000)
  }, [])

  const current = PAGES.find((p) => p.path === route)
  const { Page } = current

  return (
    <div className="rp-page">
      <header className="rp-bar">
        <div className="rp-brand">
          <span className="rp-mark">M</span>
          <div>
            <strong>Moral-Macatangay OB-GYN Clinic</strong>
            <small>Calaca, Batangas</small>
          </div>
        </div>
        <nav className="md-nav" aria-label="Secretary sections">
          {PAGES.map((p) => (
            <a key={p.path} href={`#/${p.path}`} className={p.path === route ? 'is-active' : ''} aria-current={p.path === route ? 'page' : undefined}>
              {p.label}
            </a>
          ))}
        </nav>
        <span className="rp-role">Secretary · {current.role}</span>
      </header>

      <Page notify={notify} />

      <div className="md-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`md-toast md-toast-${t.type}`} role="status">{t.message}</div>
        ))}
      </div>
    </div>
  )
}
