// Splits one day's time slots ({ time: 'HH:MM', ... }) into morning and afternoon.
// Slots are compared as 'HH:MM' strings, so 12:00 counts as afternoon.
export function groupSlotsByPeriod(slots = []) {
  return {
    morning: slots.filter((s) => s.time < '12:00'),
    afternoon: slots.filter((s) => s.time >= '12:00'),
  }
}
