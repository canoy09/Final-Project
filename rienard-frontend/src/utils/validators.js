// Validation for the booking form. Every validator returns an error message, or '' when the value is fine.

export const REASON_MIN = 5
export const REASON_MAX = 500

export function validateReason(value) {
  const r = String(value ?? '').trim()
  if (r.length < REASON_MIN) return `Tell us the reason for your visit (at least ${REASON_MIN} characters).`
  if (r.length > REASON_MAX) return `Please keep it under ${REASON_MAX} characters.`
  return ''
}

// -> { date?, time?, reason? }  (empty object = ready to review)
export function validateBooking({ date, time, reason }) {
  const errors = {}
  if (!date) errors.date = 'Choose an available date.'
  else if (!time) errors.time = 'Choose a time.'

  const reasonError = validateReason(reason)
  if (reasonError) errors.reason = reasonError
  return errors
}
