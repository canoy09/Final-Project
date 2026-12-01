// Appointment endpoints (section 3.2). All need the patient to be logged in.
import { api } from './api.js'

// 3.2.1 – status of every day in a month, for the calendar
export const getCalendar = (month) => api(`/api/appointments/calendar?month=${month}`)

// 3.2.1 – the time slots of one day
export const getAvailability = (date) => api(`/api/appointments/availability?date=${date}`)

// 3.2.2 – send an appointment request ({ date, time, reason }) -> saved as "pending"
export const createAppointment = (payload) => api('/api/appointments', { method: 'POST', body: payload })

// 3.2.3 – the patient's own appointments on one day
export const getAppointmentsForDay = (date) => api(`/api/appointments?date=${date}`)

// 3.2.3 – which days of a month have appointments (for the day selector dots)
export const getDaysWithAppointments = (month) => api(`/api/appointments/days?month=${month}`)
