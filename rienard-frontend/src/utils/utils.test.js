// Run with: npm test   (Node's built-in test runner, nothing to install)
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cx, pluralize, capitalizeWords, initial, groupSlotsByPeriod, filterByStatus, STATUS_FILTERS,
  validateBooking, validateReason, REASON_MAX,
} from './index.js'

test('cx joins truthy class names only', () => {
  assert.equal(cx('slot', false, null, undefined, '', 'is-selected'), 'slot is-selected')
  assert.equal(cx('a', 0 && 'b'), 'a')
  assert.equal(cx(), '')
})

test('pluralize', () => {
  assert.equal(pluralize(1, 'appointment'), '1 appointment')
  assert.equal(pluralize(0, 'appointment'), '0 appointments')
  assert.equal(pluralize(3, 'time slot'), '3 time slots')
  assert.equal(pluralize(2, 'child', 'children'), '2 children')
})

test('groupSlotsByPeriod puts 12:00 in the afternoon', () => {
  const slots = [{ time: '09:00' }, { time: '11:30' }, { time: '12:00' }, { time: '16:30' }]
  const { morning, afternoon } = groupSlotsByPeriod(slots)
  assert.deepEqual(morning.map((s) => s.time), ['09:00', '11:30'])
  assert.deepEqual(afternoon.map((s) => s.time), ['12:00', '16:30'])
  assert.deepEqual(groupSlotsByPeriod(), { morning: [], afternoon: [] })
})

test('validateReason enforces the length limits (after trimming)', () => {
  assert.match(validateReason('   hi  '), /at least 5 characters/)
  assert.equal(validateReason('  Pap smear '), '')
  assert.match(validateReason('x'.repeat(REASON_MAX + 1)), /under 500 characters/)
  assert.equal(validateReason('x'.repeat(REASON_MAX)), '')
})

test('validateBooking reports the first missing step, plus the reason', () => {
  assert.deepEqual(Object.keys(validateBooking({ date: '', time: '', reason: '' })), ['date', 'reason'])
  assert.deepEqual(Object.keys(validateBooking({ date: '2026-12-01', time: '', reason: 'Check-up' })), ['time'])
  assert.deepEqual(validateBooking({ date: '2026-12-01', time: '09:00', reason: 'Prenatal check-up' }), {})
})

test('capitalizeWords raises first letters only; initial gives the avatar letter', () => {
  assert.equal(capitalizeWords('rainier canoy'), 'Rainier Canoy')
  assert.equal(capitalizeWords('  ana  '), 'Ana')
  assert.equal(capitalizeWords('McDonald'), 'McDonald')
  assert.equal(capitalizeWords(null), '')
  assert.equal(initial('rainier'), 'R')
  assert.equal(initial(''), '')
  assert.equal(initial(undefined), '')
})

test('filterByStatus', () => {
  const list = [{ id: 1, status: 'pending' }, { id: 2, status: 'approved' }, { id: 3, status: 'pending' }]
  assert.equal(filterByStatus(list, 'all').length, 3)
  assert.deepEqual(filterByStatus(list, 'pending').map((a) => a.id), [1, 3])
  assert.deepEqual(filterByStatus(list, 'rejected'), [])
  assert.deepEqual(filterByStatus(undefined, 'pending'), [])
  assert.deepEqual(STATUS_FILTERS.map((f) => f.key), ['all', 'pending', 'approved', 'rejected'])
})
