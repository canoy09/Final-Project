// In-memory stand-in for src/repo/appointments.js so tests run without MySQL.

export const weekdayBlocks = [
  { start_time: '09:00:00', end_time: '12:00:00', slot_minutes: 30 },
  { start_time: '13:00:00', end_time: '17:00:00', slot_minutes: 30 },
]
export const schedule = [1, 2, 3, 4, 5].flatMap((d) => weekdayBlocks.map((b) => ({ day_of_week: d, ...b })))
schedule.push({ day_of_week: 6, start_time: '09:00:00', end_time: '12:00:00', slot_minutes: 30 })

export function makeFakeRepo() {
  const rows = []
  let nextId = 1
  return {
    rows,
    forceDuplicateOnce: false,
    async getScheduleBlocks() { return schedule },
    async getClosures(from, to) {
      return [{ date: '2026-12-25', reason: 'Christmas Day' }].filter((c) => c.date >= from && c.date <= to)
    },
    async getTakenSlots(from, to) {
      return rows.filter((r) => r.status !== 'rejected' && r.date >= from && r.date <= to)
        .map((r) => ({ date: r.date, time: r.time }))
    },
    async insert({ patientId, date, time, reason }) {
      if (this.forceDuplicateOnce) {
        this.forceDuplicateOnce = false
        throw Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' })
      }
      if (rows.some((r) => r.status !== 'rejected' && r.date === date && r.time === time)) {
        throw Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' })
      }
      const row = { id: nextId++, patientId, date, time, reason, status: 'pending', createdAt: '2026-11-27 10:00:00' }
      rows.push(row)
      return row.id
    },
    async listForPatientOnDate(patientId, date) {
      return rows.filter((r) => r.patientId === patientId && r.date === date)
        .sort((a, b) => a.time.localeCompare(b.time))
        .map(({ id, date, time, reason, status, createdAt }) => ({ id, date, time, reason, status, createdAt }))
    },
    async countsForPatient(patientId, from, to) {
      const m = new Map()
      for (const r of rows) if (r.patientId === patientId && r.date >= from && r.date <= to) m.set(r.date, (m.get(r.date) || 0) + 1)
      return [...m].map(([date, count]) => ({ date, count }))
    },
  }
}

