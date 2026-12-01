import { Navigate, Outlet } from 'react-router-dom'
import { isLoggedIn } from '../services/auth.js'

// Patient-only pages: anyone not logged in is sent to the login page
export default function RequireAuth() {
  return isLoggedIn() ? <Outlet /> : <Navigate to="/login" replace />
}
