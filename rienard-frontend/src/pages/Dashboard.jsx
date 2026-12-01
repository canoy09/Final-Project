import { Link, useOutletContext } from 'react-router-dom'
import { ArrowIcon, CalendarCheckIcon, CalendarPlusIcon } from '../components/Icons.jsx'
import { capitalizeWords } from '../utils/index.js'

export default function Dashboard() {
  const { profile } = useOutletContext()

  return (
    <>
      <h1 className="page-title">{profile ? `Welcome, ${capitalizeWords(profile.firstName)}` : 'Welcome'}</h1>
      <p className="page-sub">What would you like to do today?</p>

      <div className="tiles">
        <Link to="/book" className="tile">
          <span className="tile-icon"><CalendarPlusIcon /></span>
          <span className="tile-title">Book an appointment</span>
          <span className="tile-text">See open dates and times, then send a request to the clinic.</span>
          <span className="tile-go">Get started <ArrowIcon /></span>
        </Link>
        <Link to="/schedule" className="tile">
          <span className="tile-icon"><CalendarCheckIcon /></span>
          <span className="tile-title">My schedule</span>
          <span className="tile-text">Check your appointments for any day and whether they are approved.</span>
          <span className="tile-go">View schedule <ArrowIcon /></span>
        </Link>
      </div>
    </>
  )
}
