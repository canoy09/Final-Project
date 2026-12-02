const pesoFmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
export const peso = (n) => pesoFmt.format(Number(n) || 0)

export const toCents = (v) => Math.round(Number(v) * 100)

// Local calendar date as YYYY-MM-DD (toISOString would give the UTC date, which is
// yesterday in the Philippines before 8 AM).
export function localDate(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + days)
  return localDate(d)
}

export const fmtDate = (s) =>
  s ? new Date(`${String(s).slice(0, 10)}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : ''

export const fmtDateTime = (s) =>
  s ? new Date(s).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''

export const STOCK_LABEL = { in: 'In stock', low: 'Low stock', out: 'Out of stock' }
