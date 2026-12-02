// All SQL for the appointment feature lives here.
// Dates come back as 'YYYY-MM-DD' strings and times as 'HH:MM:SS' strings
// (the pool is created with dateStrings: true in db.js).
import { pool } from '../db.js'

const hhmm = (t) => String(t).slice(0, 5)

export const appointmentsRepo = {
  // Weekly clinic hours
  async getScheduleBlocks() {
    const [rows] = await pool.query(
      'SELECT day_of_week, start_time, end_time, slot_minutes FROM clinic_schedule ORDER BY day_of_week, start_time',
    )
    return rows
  },

  // Closed dates between two dates (inclusive) -> [{ date, reason }]
  async getClosures(from, to) {
    const [rows] = await pool.query(
      'SELECT closure_date AS date, reason FROM clinic_closures WHERE closure_date BETWEEN ? AND ?',
      [from, to],
    )
    return rows
  },

  // Slots already taken (pending or approved) -> [{ date, time: 'HH:MM' }]
  async getTakenSlots(from, to) {
    const [rows] = await pool.query(
      `SELECT appointment_date AS date, appointment_time AS time
       FROM appointments
       WHERE appointment_date BETWEEN ? AND ? AND status <> 'rejected'`,
      [from, to],
    )
    return rows.map((r) => ({ date: r.date, time: hhmm(r.time) }))
  },

  // Returns the new id. Throws ER_DUP_ENTRY if the slot was taken a moment ago.
  async insert({ patientId, date, time, reason }) {
    const [result] = await pool.query(
      `INSERT INTO appointments (patient_id, appointment_date, appointment_time, reason)
       VALUES (?, ?, ?, ?)`,
      [patientId, date, `${time}:00`, reason],
    )
    return result.insertId
  },

  // One patient's appointments on one day, earliest first
  async listForPatientOnDate(patientId, date) {
    const [rows] = await pool.query(
      `SELECT id, appointment_date AS date, appointment_time AS time, reason, status, created_at AS createdAt
       FROM appointments
       WHERE patient_id = ? AND appointment_date = ?
       ORDER BY appointment_time`,
      [patientId, date],
    )
    return rows.map((r) => ({ ...r, time: hhmm(r.time) }))
  },

  // Which days in a range have appointments for this patient -> [{ date, count }]
  async countsForPatient(patientId, from, to) {
    const [rows] = await pool.query(
      `SELECT appointment_date AS date, COUNT(*) AS count
       FROM appointments
       WHERE patient_id = ? AND appointment_date BETWEEN ? AND ?
       GROUP BY appointment_date`,
      [patientId, from, to],
    )
    return rows.map((r) => ({ date: r.date, count: Number(r.count) }))
  },
}
