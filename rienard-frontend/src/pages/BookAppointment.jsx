import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import Calendar from '../components/Calendar.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../lib/useFetch.js'
import { addMonths, formatLongDate, formatTime, monthOf, todayStr } from '../lib/dates.js'
import { createAppointment, getAvailability, getCalendar } from '../services/appointments.js'
import { REASON_MAX, cx, groupSlotsByPeriod, pluralize, validateBooking } from '../utils/index.js'

function SlotGroup({ title, slots, selected, onPick }) {
  if (!slots.length) return null
  return (
    <div className="slot-group">
      <h3 className="slot-group-title">{title}</h3>
      <div className="slots">
        {slots.map((s) => (
          <button
            key={s.time}
            type="button"
            className={cx('slot', s.time === selected && 'is-selected', !s.available && 'is-off')}
            disabled={!s.available}
            aria-pressed={s.time === selected}
            onClick={() => onPick(s.time)}
          >
            <span>{formatTime(s.time)}</span>
            {!s.available && <small>{s.reason === 'booked' ? 'Booked' : 'Unavailable'}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function BookAppointment() {
  const navigate = useNavigate()
  const { profile } = useOutletContext()
  const thisMonth = monthOf(todayStr())

  const [month, setMonth] = useState(thisMonth)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const [step, setStep] = useState('form') // 'form' -> 'review' -> 'done'
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [booked, setBooked] = useState(null)
  const headingRef = useRef(null)

  const calendar = useFetch(`calendar:${month}`, () => getCalendar(month))
  const day = useFetch(date ? `day:${date}` : null, () => getAvailability(date))

  // Move keyboard / screen-reader focus to the new heading when the step changes
  useEffect(() => {
    if (step !== 'form') headingRef.current?.focus()
  }, [step])

  const dayMap = new Map((calendar.data?.days || []).map((d) => [d.date, d]))

  function getDay(d) {
    const info = dayMap.get(d)
    if (!info) return { disabled: true, tone: 'muted' } // still loading
    switch (info.status) {
      case 'available':
        return { disabled: false, tone: 'available', hint: `${pluralize(info.availableCount, 'time slot')} available` }
      case 'full':
        return { disabled: true, tone: 'full', caption: 'Full', hint: 'fully booked' }
      case 'closed':
        return { disabled: true, tone: 'closed', caption: 'Closed', hint: 'clinic closed' }
      default:
        return { disabled: true, tone: 'muted', hint: 'not available' }
    }
  }

  function pickDate(d) {
    setDate(d)
    setTime('')
    setSubmitError('')
    setErrors((e) => ({ ...e, date: '', time: '' }))
  }

  function pickTime(t) {
    setTime(t)
    setErrors((e) => ({ ...e, time: '' }))
  }

  function goToReview() {
    setSubmitError('')
    const e = validateBooking({ date, time, reason })
    setErrors(e)
    if (Object.keys(e).length) return
    setStep('review')
    window.scrollTo({ top: 0 })
  }

  async function submit() {
    setSubmitting(true)
    setSubmitError('')
    try {
      const data = await createAppointment({ date, time, reason: reason.trim() })
      setBooked(data.appointment)
      setStep('done')
      window.scrollTo({ top: 0 })
    } catch (err) {
      setSubmitError(err.message)
      if (err.status !== 0) {
        // The server said no (e.g. someone else just took the slot): go back and refresh the times
        setStep('form')
        setTime('')
        calendar.reload()
        day.reload()
      }
    } finally {
      setSubmitting(false)
    }
  }

  function startOver() {
    setStep('form')
    setDate('')
    setTime('')
    setReason('')
    setErrors({})
    setSubmitError('')
    setBooked(null)
    calendar.reload()
  }

  // ---------- step 3: confirmation ----------
  if (step === 'done' && booked) {
    return (
      <div className="card confirm">
        <div className="confirm-icon" aria-hidden="true">✓</div>
        <h1 className="page-title" ref={headingRef} tabIndex={-1}>Request sent</h1>
        <p className="page-sub">Your appointment request was sent to the clinic.</p>

        <dl className="summary">
          <div><dt>Date</dt><dd>{formatLongDate(booked.date)}</dd></div>
          <div><dt>Time</dt><dd>{formatTime(booked.time)}</dd></div>
          <div><dt>Reason</dt><dd>{booked.reason}</dd></div>
          <div><dt>Status</dt><dd><StatusBadge status={booked.status} /></dd></div>
        </dl>

        <p className="note">
          The clinic will review your request. Your slot is held while it is pending, and the
          status will update on your schedule once it is approved or rejected.
        </p>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={() => navigate(`/schedule?date=${booked.date}`)}>
            View my schedule
          </button>
          <button type="button" className="secondary-btn" onClick={startOver}>Book another appointment</button>
        </div>
      </div>
    )
  }

  // ---------- step 2: summary before submitting ----------
  if (step === 'review') {
    return (
      <div className="card confirm">
        <h1 className="page-title" ref={headingRef} tabIndex={-1}>Review your request</h1>
        <p className="page-sub">Please check the details before sending.</p>

        {submitError && <div className="alert alert-error" role="alert">{submitError}</div>}

        <dl className="summary">
          {profile && <div><dt>Patient</dt><dd>{profile.firstName} {profile.lastName}</dd></div>}
          <div><dt>Date</dt><dd>{formatLongDate(date)}</dd></div>
          <div><dt>Time</dt><dd>{formatTime(time)}</dd></div>
          <div><dt>Reason</dt><dd>{reason.trim()}</dd></div>
        </dl>

        <p className="note">Your request will be marked <strong>pending</strong> until the clinic approves it.</p>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={submit} disabled={submitting}>
            {submitting ? 'Sending…' : 'Submit request'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => setStep('form')} disabled={submitting}>
            Back and edit
          </button>
        </div>
      </div>
    )
  }

  // ---------- step 1: choose date, time and reason ----------
  const slots = day.data?.slots || []
  const { morning, afternoon } = groupSlotsByPeriod(slots)

  return (
    <>
      <h1 className="page-title">Book an appointment</h1>
      <p className="page-sub">Pick an available date and time, then tell us why you are visiting.</p>

      {submitError && <div className="alert alert-error" role="alert">{submitError}</div>}

      <div className="book-grid">
        <section className="card" aria-labelledby="pick-date">
          <h2 className="card-title" id="pick-date"><span className="step-no">1</span>Choose a date</h2>

          {calendar.error && (
            <div className="alert alert-error" role="alert">
              {calendar.error}{' '}
              <button type="button" className="link-btn" onClick={calendar.reload}>Try again</button>
            </div>
          )}

          <Calendar
            month={month}
            onMonthChange={(delta) => setMonth((m) => addMonths(m, delta))}
            canPrev={month > thisMonth}
            canNext={month < addMonths(thisMonth, 2)}
            selected={date}
            onSelect={pickDate}
            getDay={getDay}
            busy={calendar.loading}
          />

          <ul className="legend" aria-label="Calendar legend">
            <li><span className="swatch swatch-available" />Available</li>
            <li><span className="swatch swatch-full" />Fully booked</li>
            <li><span className="swatch swatch-closed" />Closed / not available</li>
          </ul>
          {errors.date && <p className="field-error">{errors.date}</p>}
        </section>

        <div className="stack">
          <section className="card" aria-labelledby="pick-time">
            <h2 className="card-title" id="pick-time"><span className="step-no">2</span>Choose a time</h2>

            {!date && <p className="muted-text">Select a date to see the available times.</p>}

            {date && (
              <>
                <p className="chosen-date">{formatLongDate(date)}</p>
                {day.loading && <p className="muted-text" role="status">Loading times…</p>}
                {day.error && (
                  <div className="alert alert-error" role="alert">
                    {day.error}{' '}
                    <button type="button" className="link-btn" onClick={day.reload}>Try again</button>
                  </div>
                )}
                {day.data && !slots.length && <p className="muted-text">{day.data.message}</p>}
                {day.data?.status === 'full' && <p className="muted-text">{day.data.message}</p>}
                <SlotGroup title="Morning" slots={morning} selected={time} onPick={pickTime} />
                <SlotGroup title="Afternoon" slots={afternoon} selected={time} onPick={pickTime} />
              </>
            )}
            {errors.time && <p className="field-error">{errors.time}</p>}
          </section>

          <section className="card" aria-labelledby="pick-reason">
            <h2 className="card-title" id="pick-reason"><span className="step-no">3</span>Reason for visit</h2>
            <div className={cx('textarea-wrap', errors.reason && 'has-error')}>
              <textarea
                id="reason"
                rows={4}
                maxLength={REASON_MAX}
                placeholder="e.g. Prenatal check-up, Pap smear, follow-up consultation"
                value={reason}
                onChange={(e) => { setReason(e.target.value); if (errors.reason) setErrors((er) => ({ ...er, reason: '' })) }}
                aria-labelledby="pick-reason"
                aria-invalid={Boolean(errors.reason)}
              />
            </div>
            <div className="counter">{reason.length}/{REASON_MAX}</div>
            {errors.reason && <p className="field-error">{errors.reason}</p>}

            {date && time && (
              <p className="selection-chip" aria-live="polite">{formatLongDate(date)} · {formatTime(time)}</p>
            )}
            <button type="button" className="primary-btn wide" onClick={goToReview}>Review request</button>
            <p className="note small">
              Appointments can be booked from 1 hour ahead up to 60 days ahead.
              Need to see your bookings? <Link to="/schedule">Open My schedule</Link>.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
