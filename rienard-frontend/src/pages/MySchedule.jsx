import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Calendar from '../components/Calendar.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../lib/useFetch.js'
import { addDays, addMonths, formatLongDate, formatTime, isValidDateStr, monthOf, todayStr } from '../lib/dates.js'
import { getAppointmentsForDay, getDaysWithAppointments } from '../services/appointments.js'
import { STATUS_FILTERS, cx, filterByStatus, pluralize } from '../utils/index.js'

const STATUS_NOTE = {
  pending: 'Waiting for the clinic to review your request.',
  approved: 'Confirmed by the clinic. Please arrive on time.',
  rejected: 'The clinic could not accept this time. You can book another slot.',
}

export default function MySchedule() {
  const [params, setParams] = useSearchParams()
  const today = todayStr()
  const requested = params.get('date')
  const date = isValidDateStr(requested) ? requested : today

  const [month, setMonth] = useState(monthOf(date))
  const [filter, setFilter] = useState('all')

  const appts = useFetch(`appts:${date}`, () => getAppointmentsForDay(date))
  const marks = useFetch(`days:${month}`, () => getDaysWithAppointments(month))

  const counts = new Map((marks.data?.days || []).map((d) => [d.date, d.count]))

  function goTo(d) {
    setParams({ date: d }, { replace: true })
    setMonth(monthOf(d))
  }

  function getDay(d) {
    const n = counts.get(d)
    return n
      ? { disabled: false, tone: 'has', hint: pluralize(n, 'appointment') }
      : { disabled: false, tone: 'plain' }
  }

  const list = appts.data?.appointments || []
  const visible = filterByStatus(list, filter)
  const filterLabel = STATUS_FILTERS.find((f) => f.key === filter)?.label.toLowerCase()

  return (
    <>
      <h1 className="page-title">My schedule</h1>
      <p className="page-sub">Choose a day to see your appointments and their status.</p>

      <div className="toolbar">
        <div className="date-controls">
          <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => goTo(addDays(date, -1))}>‹</button>
          <input
            type="date" className="date-input" aria-label="Go to a date" value={date}
            onChange={(e) => { if (isValidDateStr(e.target.value)) goTo(e.target.value) }}
          />
          <button type="button" className="icon-btn" aria-label="Next day" onClick={() => goTo(addDays(date, 1))}>›</button>
          <button type="button" className="pill" disabled={date === today} onClick={() => goTo(today)}>Today</button>
        </div>

        <div className="filters" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key} type="button" className={cx('pill', filter === f.key && 'is-active')}
              aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="book-grid">
        <section className="card" aria-label="Day selector">
          <Calendar
            month={month}
            onMonthChange={(delta) => setMonth((m) => addMonths(m, delta))}
            canPrev
            canNext
            selected={date}
            onSelect={goTo}
            getDay={getDay}
            busy={marks.loading}
          />
          <ul className="legend" aria-label="Calendar legend">
            <li><span className="swatch swatch-has" />Has appointment</li>
            <li><u>12</u>Today is underlined</li>
          </ul>
        </section>

        <section className="card" aria-label="Appointments for the selected day">
          <h2 className="day-title" aria-live="polite">{formatLongDate(date)}</h2>

          {appts.loading && <p className="muted-text" role="status">Loading appointments…</p>}

          {appts.error && (
            <div className="alert alert-error" role="alert">
              {appts.error}{' '}
              <button type="button" className="link-btn" onClick={appts.reload}>Try again</button>
            </div>
          )}

          {appts.data && list.length === 0 && (
            <div className="empty">
              <p className="empty-title">No appointments on this day</p>
              <p className="muted-text">You have nothing scheduled for {formatLongDate(date)}.</p>
              <Link to="/book" className="primary-btn as-link">Book an appointment</Link>
            </div>
          )}

          {appts.data && list.length > 0 && visible.length === 0 && (
            <div className="empty">
              <p className="empty-title">No {filterLabel} appointments</p>
              <p className="muted-text">You have {pluralize(list.length, 'appointment')} on this day with another status.</p>
              <button type="button" className="secondary-btn" onClick={() => setFilter('all')}>Show all</button>
            </div>
          )}

          {visible.length > 0 && (
            <ul className="appt-list">
              {visible.map((a) => (
                <li key={a.id} className={cx('appt', `appt-${a.status}`)}>
                  <div className="appt-time">{formatTime(a.time)}</div>
                  <div className="appt-body">
                    <div className="appt-top">
                      <span className="appt-reason">{a.reason}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="appt-note">{STATUS_NOTE[a.status]}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
