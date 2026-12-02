import { Router } from 'express'
import { requirePatient } from '../middleware/auth.js'
import {
  RULES, dayOfWeek, evaluateDay, groupByWeekday, isValidDate, isValidMonth, isValidTime,
  monthRange, nowInClinicTime,
} from '../lib/slots.js'

const REASON_MIN = 5
const REASON_MAX = 500
const SLOT_TAKEN = 'Sorry, that time slot was just taken. Please choose another one.'

// `repo` and `clock` are injected so the routes can be tested without MySQL.
export function createAppointmentsRouter(repo, clock = () => new Date()) {
  const router = Router()
  router.use(requirePatient) // every appointment feature needs a logged-in patient

  // Loads everything needed to evaluate any date between `from` and `to`
  // using only 3 queries, then returns a function: date -> day result.
  async function dayEvaluator(from, to) {
    const [blockRows, closures, taken] = await Promise.all([
      repo.getScheduleBlocks(),
      repo.getClosures(from, to),
      repo.getTakenSlots(from, to),
    ])
    const blocksByDow = groupByWeekday(blockRows)
    const closureByDate = new Map(closures.map((c) => [c.date, c.reason]))
    const takenByDate = new Map()
    for (const t of taken) {
      if (!takenByDate.has(t.date)) takenByDate.set(t.date, new Set())
      takenByDate.get(t.date).add(t.time)
    }
    const now = nowInClinicTime(clock())
    return (date) =>
      evaluateDay({
        date,
        blocks: blocksByDow.get(dayOfWeek(date)) || [],
        closureReason: closureByDate.get(date) || null,
        takenTimes: takenByDate.get(date) || new Set(),
        now,
      })
  }

  const serverError = (res, err) => {
    console.error(err)
    res.status(500).json({ message: 'Server error. Please try again.' })
  }

  // 3.2.1  GET /api/appointments/availability?date=YYYY-MM-DD
  // The time slots of one day, each marked available or not.
  router.get('/availability', async (req, res) => {
    const { date } = req.query
    if (!isValidDate(date)) return res.status(400).json({ message: 'Provide a valid date (YYYY-MM-DD).' })
    try {
      const evaluate = await dayEvaluator(date, date)
      res.json(evaluate(date))
    } catch (err) {
      serverError(res, err)
    }
  })

  // 3.2.1  GET /api/appointments/calendar?month=YYYY-MM
  // One status per day of the month, for drawing the calendar.
  router.get('/calendar', async (req, res) => {
    const { month } = req.query
    if (!isValidMonth(month)) return res.status(400).json({ message: 'Provide a valid month (YYYY-MM).' })
    try {
      const { first, last, dates } = monthRange(month)
      const evaluate = await dayEvaluator(first, last)
      const days = dates.map((date) => {
        const { status, availableCount, message } = evaluate(date)
        return { date, status, availableCount, message }
      })
      res.json({ month, days, rules: { maxAdvanceDays: RULES.maxAdvanceDays, minLeadMinutes: RULES.minLeadMinutes } })
    } catch (err) {
      serverError(res, err)
    }
  })

  // 3.2.2  POST /api/appointments   { date, time, reason }
  router.post('/', async (req, res) => {
    const { date, time } = req.body || {}
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : ''

    if (!isValidDate(date)) return res.status(400).json({ message: 'Choose a valid appointment date.' })
    if (!isValidTime(time)) return res.status(400).json({ message: 'Choose a valid appointment time.' })
    if (reason.length < REASON_MIN) return res.status(400).json({ message: 'Tell us the reason for your visit (at least 5 characters).' })
    if (reason.length > REASON_MAX) return res.status(400).json({ message: `Reason for visit must be ${REASON_MAX} characters or fewer.` })

    try {
      // Re-check availability right now (never trust what the page showed earlier)
      const evaluate = await dayEvaluator(date, date)
      const day = evaluate(date)

      if (day.status === 'past' || day.status === 'too_far') return res.status(400).json({ message: day.message })
      if (day.status === 'closed') return res.status(409).json({ message: day.message })

      const slot = day.slots.find((s) => s.time === time)
      if (!slot) return res.status(400).json({ message: 'That time is not part of the clinic schedule.' })
      if (!slot.available) {
        return slot.reason === 'booked'
          ? res.status(409).json({ message: SLOT_TAKEN })
          : res.status(400).json({ message: 'That time is too soon to book. Please choose a later slot.' })
      }

      let id
      try {
        id = await repo.insert({ patientId: req.patientId, date, time, reason })
      } catch (err) {
        // Two patients clicked at the same moment: the database's unique key lets only one win
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: SLOT_TAKEN })
        throw err
      }

      res.status(201).json({
        message: 'Your appointment request was sent and is waiting for approval.',
        appointment: { id, date, time, reason, status: 'pending' },
      })
    } catch (err) {
      serverError(res, err)
    }
  })

  // 3.2.3  GET /api/appointments?date=YYYY-MM-DD
  // The logged-in patient's own appointments for one day, with status.
  router.get('/', async (req, res) => {
    const { date } = req.query
    if (!isValidDate(date)) return res.status(400).json({ message: 'Provide a valid date (YYYY-MM-DD).' })
    try {
      const appointments = await repo.listForPatientOnDate(req.patientId, date)
      res.json({ date, appointments })
    } catch (err) {
      serverError(res, err)
    }
  })

  // 3.2.3  GET /api/appointments/days?month=YYYY-MM
  // Which days of the month have appointments (so the day selector can mark them).
  router.get('/days', async (req, res) => {
    const { month } = req.query
    if (!isValidMonth(month)) return res.status(400).json({ message: 'Provide a valid month (YYYY-MM).' })
    try {
      const { first, last } = monthRange(month)
      const days = await repo.countsForPatient(req.patientId, first, last)
      res.json({ month, days })
    } catch (err) {
      serverError(res, err)
    }
  })

  return router
}
