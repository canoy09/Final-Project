// The patient code is derived from the auto-increment patient row ID.
// Example: OBG-2026-000123
export function generatePatientCode(id, date = new Date()) {
  const year = date.getFullYear();
  return `OBG-${year}-${String(id).padStart(6, '0')}`;
}
