const pool = require('../config/db')
const { isValidISODate } = require('../utils/validate')

const rawStart = Number(process.env.CLINIC_START_HOUR || 8)
const rawEnd = Number(process.env.CLINIC_END_HOUR || 17)
const rawSlot = Number(process.env.CLINIC_SLOT_MINUTES || 30)
const START_HOUR = Number.isInteger(rawStart) && rawStart >= 0 && rawStart <= 23 ? rawStart : 8
const END_HOUR = Number.isInteger(rawEnd) && rawEnd > START_HOUR && rawEnd <= 24 ? rawEnd : 17
const SLOT_MINUTES = [15, 30, 60].includes(rawSlot) ? rawSlot : 30

function clinicDateTime() {
  const now = new Date()
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.CLINIC_TIME_ZONE || 'Asia/Manila' }).format(now)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.CLINIC_TIME_ZONE || 'Asia/Manila',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(now)
  return { date, time }
}
function validTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}
function makeSlots() {
  const slots = []
  for (let minutes = START_HOUR * 60; minutes < END_HOUR * 60; minutes += SLOT_MINUTES) {
    slots.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`)
  }
  return slots
}

async function availability(req, res, next) {
  try {
    const { date } = req.query
    if (!isValidISODate(date)) return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' })
    const [bookedRows] = await pool.query(
      `SELECT TIME_FORMAT(appointment_time, '%H:%i') AS time
         FROM appointments
        WHERE appointment_date = ? AND status IN ('pending','approved')
       UNION
       SELECT TIME_FORMAT(appointment_time, '%H:%i') AS time
         FROM follow_up_appointments
        WHERE appointment_date = ? AND status = 'scheduled'`,
      [date, date],
    )
    const booked = new Set(bookedRows.map((row) => row.time))
    const now = clinicDateTime()
    const slots = makeSlots().map((time) => ({
      time,
      available: !booked.has(time) && !(date === now.date && time <= now.time),
    }))
    return res.set('Cache-Control', 'no-store').json({ date, slots })
  } catch (err) { return next(err) }
}

async function createFollowUp(req, res, next) {
  const patientId = Number(req.body?.patientId)
  const checkupId = Number(req.body?.previousCheckupId)
  const date = req.body?.date
  const time = req.body?.time
  const reason = req.body?.reason == null ? null : String(req.body.reason).trim()
  const notes = req.body?.notes == null ? null : String(req.body.notes).trim()

  if (!Number.isSafeInteger(patientId) || patientId < 1 || !Number.isSafeInteger(checkupId) || checkupId < 1)
    return res.status(400).json({ message: 'A valid patient and previous check-up are required.' })
  if (!isValidISODate(date)) return res.status(400).json({ message: 'Choose a valid follow-up date.' })
  if (!validTime(time)) return res.status(400).json({ message: 'Choose a valid time in HH:MM format.' })
  const now = clinicDateTime()
  if (date < now.date || (date === now.date && time <= now.time))
    return res.status(400).json({ message: 'Follow-up date and time must be in the future.' })
  if (reason && reason.length > 500) return res.status(400).json({ message: 'Reason must be 500 characters or fewer.' })
  if (notes && notes.length > 5000) return res.status(400).json({ message: 'Notes must be 5,000 characters or fewer.' })
  const slotMinutes = SLOT_MINUTES
  const [hour, minute] = time.split(':').map(Number)
  const total = hour * 60 + minute
  if (total < START_HOUR * 60 || total >= END_HOUR * 60 || minute % slotMinutes !== 0)
    return res.status(400).json({ message: 'Selected time is outside clinic hours or is not an offered time slot.' })

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()
    const [[checkup]] = await connection.query(
      `SELECT c.id, c.patient_id
         FROM checkups c
         JOIN patients p ON p.id = c.patient_id
        WHERE c.id = ? AND c.patient_id = ?
        FOR UPDATE`,
      [checkupId, patientId],
    )
    if (!checkup) {
      await connection.rollback()
      return res.status(404).json({ message: 'The selected previous check-up does not belong to this patient.' })
    }

    // Lock matching schedule rows and re-check both appointment sources inside the transaction.
    await connection.query(
      `SELECT id FROM appointments
        WHERE appointment_date = ? AND appointment_time = ?
          AND status IN ('pending','approved') FOR UPDATE`,
      [date, `${time}:00`],
    )
    const [[existing]] = await connection.query(
      `SELECT id FROM follow_up_appointments
        WHERE appointment_date = ? AND appointment_time = ? AND status = 'scheduled'
        FOR UPDATE`,
      [date, `${time}:00`],
    )
    const [[existingAppointment]] = await connection.query(
      `SELECT id FROM appointments
        WHERE appointment_date = ? AND appointment_time = ?
          AND status IN ('pending','approved') LIMIT 1`,
      [date, `${time}:00`],
    )
    if (existing || existingAppointment) {
      await connection.rollback()
      return res.status(409).json({ message: 'That date and time has already been booked. Please choose another available slot.' })
    }

    const [result] = await connection.query(
      `INSERT INTO follow_up_appointments
        (patient_id, previous_checkup_id, appointment_date, appointment_time, reason, notes, created_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [patientId, checkupId, date, `${time}:00`, reason, notes, req.admin.id],
    )
    await connection.commit()
    return res.status(201).json({
      message: 'Follow-up check-up scheduled successfully.',
      followUp: { id: result.insertId, patientId, previousCheckupId: checkupId, date, time, reason, notes, status: 'scheduled' },
    })
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {})
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That follow-up time was just booked. Please choose another slot.' })
    return next(err)
  } finally { if (connection) connection.release() }
}

async function listFollowUps(req, res, next) {
  try {
    const { date, patientId } = req.query
    if (date !== undefined && !isValidISODate(date)) return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' })
    const where = []
    const values = []
    if (date) { where.push('f.appointment_date = ?'); values.push(date) }
    if (patientId !== undefined) {
      const id = Number(patientId)
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: 'Patient ID must be a positive number.' })
      where.push('f.patient_id = ?'); values.push(id)
    }
    const [rows] = await pool.query(
      `SELECT f.id, f.patient_id AS patientId, f.previous_checkup_id AS previousCheckupId,
              DATE_FORMAT(f.appointment_date, '%Y-%m-%d') AS date,
              TIME_FORMAT(f.appointment_time, '%H:%i') AS time,
              p.full_name AS patientName, f.reason, f.notes, f.status,
              c.service AS previousService
         FROM follow_up_appointments f
         JOIN patients p ON p.id = f.patient_id
         JOIN checkups c ON c.id = f.previous_checkup_id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY f.appointment_date, f.appointment_time, f.id`,
      values,
    )
    return res.set('Cache-Control', 'no-store').json({ followUps: rows })
  } catch (err) { return next(err) }
}

module.exports = { availability, createFollowUp, listFollowUps }
