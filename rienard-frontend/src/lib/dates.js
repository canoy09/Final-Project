// Date helpers that work on plain 'YYYY-MM-DD' / 'YYYY-MM' strings.
// (Never use toISOString() for this: it shifts dates by the time zone.)

const pad = (n) => String(n).padStart(2, '0')
const parts = (dateStr) => dateStr.split('-').map(Number)

export const toDateStr = (y, m, d) => `${y}-${pad(m)}-${pad(d)}` // m is 1-12

export function todayStr() {
  const n = new Date()
  return toDateStr(n.getFullYear(), n.getMonth() + 1, n.getDate())
}

export const monthOf = (dateStr) => dateStr.slice(0, 7)

export function addDays(dateStr, n) {
  const [y, m, d] = parts(dateStr)
  const dt = new Date(y, m - 1, d + n)
  return toDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

export function addMonths(month, n) {
  const [y, m] = parts(month)
  const dt = new Date(y, m - 1 + n, 1)
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`
}

// Cells for a month calendar: leading `null`s so day 1 lands on the right weekday (Sun first)
export function monthCells(month) {
  const [y, m] = parts(month)
  const lead = new Date(y, m - 1, 1).getDay()
  const count = new Date(y, m, 0).getDate()
  return [
    ...Array(lead).fill(null),
    ...Array.from({ length: count }, (_, i) => toDateStr(y, m, i + 1)),
  ]
}

export function formatMonth(month) {
  const [y, m] = parts(month)
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
}

export function formatLongDate(dateStr) {
  const [y, m, d] = parts(dateStr)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
}

// '14:30' -> '2:30 PM'
export function formatTime(time) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`
}

// True for real calendar dates in 'YYYY-MM-DD' form (rejects 2026-02-30)
export function isValidDateStr(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = parts(value)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}
