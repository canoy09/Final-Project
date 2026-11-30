const pool = require('../config/db')
const { isValidISODate } = require('../utils/validate')

const VALID_STATUSES = ['pending', 'approved', 'rejected', 'completed']

async function listAppointments(req, res, next) {
  try {
    const { date, status } = req.query
    if (date !== undefined && (typeof date !== 'string' || !isValidISODate(date))) {
      return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' })
    }
    if (status !== undefined && (typeof status !== 'string' || !VALID_STATUSES.includes(status))) {
      return res.status(400).json({ message: `Status must be one of: ${VALID_STATUSES.join(', ')}.` })
    }

    const conditions = []
    const values = []
    if (date) { conditions.push('appointment_date = ?'); values.push(date) }
    if (status) { conditions.push('status = ?'); values.push(status) }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    const [rows] = await pool.query(
      `SELECT id, DATE_FORMAT(appointment_date, '%Y-%m-%d') AS date,
              TIME_FORMAT(appointment_time, '%H:%i') AS time,
              patient_name AS patientName, status, appointment_type AS type, contact, notes
       FROM appointments ${where}
       ORDER BY appointment_date ASC, appointment_time ASC, id ASC`,
      values,
    )
    const followConditions = []
    const followValues = []
    if (date) { followConditions.push('f.appointment_date = ?'); followValues.push(date) }
    if (status === 'approved') followConditions.push("f.status = 'scheduled'")
    else if (status === 'completed') followConditions.push("f.status = 'completed'")
    else if (status === 'pending' || status === 'rejected') followConditions.push('1 = 0')
    if (!status || status === 'approved' || status === 'completed') {
      const followWhere = followConditions.length ? `WHERE ${followConditions.join(' AND ')}` : ''
      const [followRows] = await pool.query(
        `SELECT CONCAT('fu-', f.id) AS id, DATE_FORMAT(f.appointment_date, '%Y-%m-%d') AS date,
                TIME_FORMAT(f.appointment_time, '%H:%i') AS time,
                p.full_name AS patientName,
                CASE WHEN f.status = 'completed' THEN 'completed' ELSE 'approved' END AS status,
                'Follow-up check-up' AS type, p.contact_number AS contact,
                COALESCE(f.reason, f.notes, 'Follow-up from previous check-up') AS notes
           FROM follow_up_appointments f
           JOIN patients p ON p.id = f.patient_id
          ${followWhere}
          ORDER BY f.appointment_date, f.appointment_time, f.id`,
        followValues,
      )
      rows.push(...followRows)
      rows.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || String(a.id).localeCompare(String(b.id)))
    }
    return res.json({ appointments: rows })
  } catch (err) {
    return next(err)
  }
}

module.exports = { listAppointments }
