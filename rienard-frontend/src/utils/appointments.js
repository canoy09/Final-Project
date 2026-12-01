// Status filter used by the My schedule page. `key` matches the status the backend sends.
export const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
]

export function filterByStatus(appointments = [], status = 'all') {
  return status === 'all' ? appointments : appointments.filter((a) => a.status === status)
}
