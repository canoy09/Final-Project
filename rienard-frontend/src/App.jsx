import { Navigate, Route, Routes } from 'react-router-dom'
import { isLoggedIn } from './services/auth.js'
import PatientLogin from './pages/PatientLogin.jsx'
import PatientSignUp from './pages/PatientSignUp.jsx'
import RequireAuth from './pages/RequireAuth.jsx'
import PatientLayout from './pages/PatientLayout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import BookAppointment from './pages/BookAppointment.jsx'
import MySchedule from './pages/MySchedule.jsx'

export default function App() {
  const home = isLoggedIn() ? '/dashboard' : '/login'

  return (
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/login" element={<PatientLogin />} />
      <Route path="/signup" element={<PatientSignUp />} />

      {/* Patient-only pages (need a login) */}
      <Route element={<RequireAuth />}>
        <Route element={<PatientLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/book" element={<BookAppointment />} />
          <Route path="/schedule" element={<MySchedule />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}
