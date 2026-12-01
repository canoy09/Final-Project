// Adds starter patient accounts (and sample appointments) to the real MySQL database.
// Run:  npm run seed
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { pool } from './db.js'
import { addDays, dayOfWeek, nowInClinicTime } from './lib/slots.js'

if (process.env.NODE_ENV === 'production') {
  console.error('Seeding is disabled in production.')
  process.exit(1)
}

const patients = [
  { firstName: 'Ana', lastName: 'Reyes', email: 'ana.reyes@clinic.test', phone: '09171234501', password: 'Patient123' },
  { firstName: 'Liza', lastName: 'Cruz', email: 'liza.cruz@clinic.test', phone: '09171234502', password: 'Patient123' },
]

const conn = await pool.getConnection()
try {
  for (const p of patients) {
    const [exists] = await conn.query('SELECT id FROM patients WHERE email = ?', [p.email])
    if (exists.length) {
      console.log(`Skipped (already exists): ${p.email}`)
      continue
    }
    const hash = await bcrypt.hash(p.password, 12)
    await conn.beginTransaction()
    const [r] = await conn.query('INSERT INTO patients (email, password_hash) VALUES (?, ?)', [p.email, hash])
    await conn.query(
      'INSERT INTO patient_profiles (patient_id, first_name, last_name, phone) VALUES (?, ?, ?, ?)',
      [r.insertId, p.firstName, p.lastName, p.phone],
    )
    await conn.commit()
    console.log(`Added: ${p.email}  (password: ${p.password})`)
  }

  // Sample appointments for Ana so the schedule page has something to show.
  // One of each status (the secretary module will normally set approved/rejected).
  const [[ana]] = await conn.query('SELECT id FROM patients WHERE email = ?', ['ana.reyes@clinic.test'])
  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM appointments WHERE patient_id = ?', [ana.id])
  if (n > 0) {
    console.log('Skipped sample appointments (Ana already has some).')
  } else {
    // next 3 Mon-Fri dates, starting tomorrow (clinic time)
    const days = []
    let d = addDays(nowInClinicTime().date, 1)
    while (days.length < 3) {
      const dow = dayOfWeek(d)
      if (dow >= 1 && dow <= 5) days.push(d)
      d = addDays(d, 1)
    }
    const samples = [
      { date: days[0], time: '09:00:00', reason: 'Prenatal check-up', status: 'approved' },
      { date: days[0], time: '14:00:00', reason: 'Pap smear', status: 'pending' },
      { date: days[1], time: '10:30:00', reason: 'Ultrasound follow-up', status: 'pending' },
      { date: days[2], time: '13:00:00', reason: 'Consultation', status: 'rejected' },
    ]
    for (const a of samples) {
      try {
        await conn.query(
          'INSERT INTO appointments (patient_id, appointment_date, appointment_time, reason, status) VALUES (?, ?, ?, ?, ?)',
          [ana.id, a.date, a.time, a.reason, a.status],
        )
        console.log(`Added appointment: ${a.date} ${a.time.slice(0, 5)}  ${a.status}  (${a.reason})`)
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY') throw err
        console.log(`Skipped (slot taken): ${a.date} ${a.time.slice(0, 5)}`)
      }
    }
  }
} catch (err) {
  await conn.rollback()
  console.error('Seeding failed:', err.code || err.message)
  process.exitCode = 1
} finally {
  conn.release()
  await pool.end()
}
