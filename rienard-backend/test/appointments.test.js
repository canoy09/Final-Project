// Run with:  npm test      (no MySQL needed - uses an in-memory fake repo)
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import { createAppointmentsRouter } from '../src/routes/appointments.js'
import { makeFakeRepo, weekdayBlocks } from './fakeRepo.js'
import {
  buildSlotTimes, evaluateDay, isValidDate, isValidTime, nowInClinicTime, addDays, dayOfWeek,
} from '../src/lib/slots.js'

process.env.JWT_SECRET = 'test-secret'

// "Now" = Friday 27 Nov 2026, 10:00 in Manila (02:00 UTC)
const NOW = new Date('2026-11-27T02:00:00Z')

let server, base, repo
const tokenFor = (id) => jwt.sign({ id, role: 'patient' }, process.env.JWT_SECRET)
const A = () => tokenFor(1)
const B = () => tokenFor(2)

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}/api/appointments${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, data: await res.json() }
}

before(async () => {
  repo = makeFakeRepo()
  const app = express()
  app.use(express.json())
  app.use('/api/appointments', createAppointmentsRouter(repo, () => NOW))
  await new Promise((r) => { server = app.listen(0, r) })
  base = `http://localhost:${server.address().port}`
})
after(() => server.close())

// ---------- pure logic ----------

test('slot builder splits blocks and skips the lunch break', () => {
  const t = buildSlotTimes(weekdayBlocks)
  assert.equal(t.length, 6 + 8)
  assert.equal(t[0], '09:00')
  assert.ok(t.includes('11:30'))
  assert.ok(!t.includes('12:00') && !t.includes('12:30'))
  assert.equal(t.at(-1), '16:30')
})

test('date/time validators', () => {
  assert.ok(isValidDate('2026-12-01'))
  assert.ok(!isValidDate('2026-02-30'))
  assert.ok(!isValidDate('12/01/2026'))
  assert.ok(isValidTime('09:30') && !isValidTime('9:30') && !isValidTime('24:00'))
})

test('clinic time is Manila time, not server time', () => {
  assert.deepEqual(nowInClinicTime(new Date('2026-11-26T20:00:00Z')), { date: '2026-11-27', minutes: 4 * 60 })
  assert.equal(dayOfWeek('2026-11-27'), 5)
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
})

test('evaluateDay: past, too far, full', () => {
  const now = nowInClinicTime(NOW)
  assert.equal(evaluateDay({ date: '2026-11-26', blocks: weekdayBlocks, now }).status, 'past')
  assert.equal(evaluateDay({ date: '2027-03-01', blocks: weekdayBlocks, now }).status, 'too_far')
  const all = new Set(buildSlotTimes(weekdayBlocks))
  assert.equal(evaluateDay({ date: '2026-12-01', blocks: weekdayBlocks, takenTimes: all, now }).status, 'full')
})

// ---------- API ----------

test('requires login', async () => {
  assert.equal((await call('/availability?date=2026-12-01')).status, 401)
  assert.equal((await call('/availability?date=2026-12-01', { token: 'junk' })).status, 401)
  assert.equal((await call('/?date=2026-12-01')).status, 401)
})

test('3.2.1 availability: today hides slots that start within the next hour', async () => {
  const { status, data } = await call('/availability?date=2026-11-27', { token: A() })
  assert.equal(status, 200)
  assert.equal(data.status, 'available')
  const by = Object.fromEntries(data.slots.map((s) => [s.time, s]))
  assert.equal(by['10:30'].available, false)
  assert.equal(by['10:30'].reason, 'passed')
  assert.equal(by['11:00'].available, true) // exactly 1 hour ahead is allowed
})

test('3.2.1 availability: Sunday and holidays are closed, past dates rejected', async () => {
  assert.equal((await call('/availability?date=2026-11-29', { token: A() })).data.status, 'closed')
  const xmas = (await call('/availability?date=2026-12-25', { token: A() })).data
  assert.equal(xmas.status, 'closed')
  assert.match(xmas.message, /Christmas/)
  assert.equal((await call('/availability?date=2026-11-01', { token: A() })).data.status, 'past')
  assert.equal((await call('/availability?date=nope', { token: A() })).status, 400)
})

test('3.2.1 calendar returns one status per day', async () => {
  const { status, data } = await call('/calendar?month=2026-12', { token: A() })
  assert.equal(status, 200)
  assert.equal(data.days.length, 31)
  const d = Object.fromEntries(data.days.map((x) => [x.date, x.status]))
  assert.equal(d['2026-12-01'], 'available')
  assert.equal(d['2026-12-06'], 'closed') // Sunday
  assert.equal(d['2026-12-25'], 'closed') // holiday
  assert.equal((await call('/calendar?month=2026-13', { token: A() })).status, 400)
})

test('3.2.2 booking: saved as pending, then the slot shows as booked for others', async () => {
  const r = await call('/', { method: 'POST', token: A(), body: { date: '2026-12-01', time: '09:00', reason: 'Prenatal check-up' } })
  assert.equal(r.status, 201)
  assert.equal(r.data.appointment.status, 'pending')
  assert.equal(repo.rows.length, 1)

  const day = (await call('/availability?date=2026-12-01', { token: B() })).data
  assert.equal(day.slots.find((s) => s.time === '09:00').reason, 'booked')
  assert.equal(day.availableCount, 13)
})

test('3.2.2 booking: double booking is refused (re-check on submit)', async () => {
  const r = await call('/', { method: 'POST', token: B(), body: { date: '2026-12-01', time: '09:00', reason: 'Pap smear' } })
  assert.equal(r.status, 409)
  assert.equal(repo.rows.length, 1)
})

test('3.2.2 booking: database unique-key race is also reported as 409', async () => {
  repo.forceDuplicateOnce = true
  const r = await call('/', { method: 'POST', token: B(), body: { date: '2026-12-02', time: '09:00', reason: 'Pap smear' } })
  assert.equal(r.status, 409)
})

test('3.2.2 booking: a rejected appointment frees its slot', async () => {
  repo.rows[0].status = 'rejected'
  const r = await call('/', { method: 'POST', token: B(), body: { date: '2026-12-01', time: '09:00', reason: 'Pap smear' } })
  assert.equal(r.status, 201)
})

test('3.2.2 booking: validation', async () => {
  const bad = async (body, code) => assert.equal((await call('/', { method: 'POST', token: A(), body })).status, code, JSON.stringify(body))
  await bad({ date: '2026-12-03', time: '09:00', reason: 'abc' }, 400) // reason too short
  await bad({ date: '2026-12-03', time: '09:00', reason: 'x'.repeat(501) }, 400)
  await bad({ date: '2026-12-03', time: '9am', reason: 'Check-up' }, 400)
  await bad({ date: '2026-02-30', time: '09:00', reason: 'Check-up' }, 400)
  await bad({ date: '2026-11-20', time: '09:00', reason: 'Check-up' }, 400) // past
  await bad({ date: '2027-06-01', time: '09:00', reason: 'Check-up' }, 400) // too far
  await bad({ date: '2026-12-03', time: '12:00', reason: 'Check-up' }, 400) // lunch break, not a slot
  await bad({ date: '2026-12-03', time: '09:15', reason: 'Check-up' }, 400) // off-grid
  await bad({ date: '2026-11-27', time: '10:30', reason: 'Check-up' }, 400) // too soon today
  await bad({ date: '2026-12-25', time: '09:00', reason: 'Check-up' }, 409) // closed
  await bad({ date: '2026-12-06', time: '09:00', reason: 'Check-up' }, 409) // Sunday
  await bad({}, 400)
})

test('3.2.3 day schedule: only my own appointments, ordered, with status', async () => {
  await call('/', { method: 'POST', token: A(), body: { date: '2026-12-08', time: '14:00', reason: 'Follow-up' } })
  await call('/', { method: 'POST', token: A(), body: { date: '2026-12-08', time: '09:30', reason: 'Ultrasound' } })
  await call('/', { method: 'POST', token: B(), body: { date: '2026-12-08', time: '10:00', reason: 'Someone else' } })
  repo.rows.find((r) => r.reason === 'Ultrasound').status = 'approved'

  const { status, data } = await call('/?date=2026-12-08', { token: A() })
  assert.equal(status, 200)
  assert.deepEqual(data.appointments.map((a) => [a.time, a.status]), [['09:30', 'approved'], ['14:00', 'pending']])

  const empty = await call('/?date=2026-12-09', { token: A() })
  assert.deepEqual(empty.data.appointments, [])
  assert.equal((await call('/', { token: A() })).status, 400)
})

test('3.2.3 days: marks which days have my appointments', async () => {
  const { data } = await call('/days?month=2026-12', { token: A() })
  assert.ok(data.days.some((d) => d.date === '2026-12-08' && d.count === 2))
  assert.ok(!data.days.some((d) => d.date === '2026-12-09'))
})
