// Pure scheduling logic (no database, no Express) so it is easy to test.
//
// All "today / now" decisions use the clinic's time zone (Asia/Manila),
// NOT the server's time zone, so the result is the same wherever the API runs.

export const RULES = {
  timeZone: 'Asia/Manila',
  minLeadMinutes: 60, // a slot must start at least 1 hour from now
  maxAdvanceDays: 60, // patients can book up to 60 days ahead
}

// ---------- validation helpers ----------

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export const isValidMonth = (value) => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
export const isValidTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

// ---------- date / time helpers (all work on plain strings) ----------

const pad = (n) => String(n).padStart(2, '0')

export function timeToMinutes(t) {
  const [h, m] = String(t).split(':').map(Number)
  return h * 60 + m
}

export const minutesToTime = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

// 0 = Sunday ... 6 = Saturday
export function dayOfWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

// 'YYYY-MM' -> { first: 'YYYY-MM-01', last: 'YYYY-MM-31', dates: [...] }
export function monthRange(month) {
  const [y, m] = month.split('-').map(Number)
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const dates = Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`)
  return { first: dates[0], last: dates[count - 1], dates }
}

// Current date + minutes-since-midnight in the clinic's time zone
export function nowInClinicTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: RULES.timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type).value
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

// ---------- slot generation ----------

// Turn DB rows [{ start_time, end_time, slot_minutes }] into ['09:00', '09:30', ...]
export function buildSlotTimes(blocks) {
  const times = new Set()
  for (const b of blocks) {
    const step = Number(b.slot_minutes)
    const start = timeToMinutes(b.start_time)
    const end = timeToMinutes(b.end_time)
    if (!(step > 0)) continue
    for (let t = start; t + step <= end; t += step) times.add(t)
  }
  return [...times].sort((a, b) => a - b).map(minutesToTime)
}

// Group schedule rows by weekday -> Map<number, rows[]>
export function groupByWeekday(rows) {
  const map = new Map()
  for (const r of rows) {
    const dow = Number(r.day_of_week)
    if (!map.has(dow)) map.set(dow, [])
    map.get(dow).push(r)
  }
  return map
}

// Decide what a single date looks like.
//   status: 'available' | 'full' | 'closed' | 'past' | 'too_far'
//   slots:  [{ time: '09:00', available: boolean, reason: null | 'booked' | 'passed' }]
export function evaluateDay({ date, blocks = [], closureReason = null, takenTimes = new Set(), now }) {
  const base = { date, slots: [], availableCount: 0, message: null }

  if (date < now.date) {
    return { ...base, status: 'past', message: 'This date has already passed.' }
  }
  if (date > addDays(now.date, RULES.maxAdvanceDays)) {
    return { ...base, status: 'too_far', message: `Appointments can be booked up to ${RULES.maxAdvanceDays} days ahead.` }
  }
  if (closureReason) {
    return { ...base, status: 'closed', message: `The clinic is closed: ${closureReason}.` }
  }

  const times = buildSlotTimes(blocks)
  if (!times.length) {
    return { ...base, status: 'closed', message: 'The clinic is closed on this day.' }
  }

  const earliest = now.minutes + RULES.minLeadMinutes
  const slots = times.map((time) => {
    if (takenTimes.has(time)) return { time, available: false, reason: 'booked' }
    if (date === now.date && timeToMinutes(time) < earliest) return { time, available: false, reason: 'passed' }
    return { time, available: true, reason: null }
  })
  const availableCount = slots.filter((s) => s.available).length

  return {
    date,
    status: availableCount ? 'available' : 'full',
    slots,
    availableCount,
    message: availableCount ? null : 'All time slots on this day are taken.',
  }
}
