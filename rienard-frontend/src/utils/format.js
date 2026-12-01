// '1 appointment', '3 appointments'  (pass a plural for irregular words)
export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

// 'rainier canoy' -> 'Rainier Canoy'. Only raises the first letter of each word, so 'McDonald' stays as typed.
export function capitalizeWords(text) {
  return String(text ?? '').trim().replace(/(^|\s)(\p{L})/gu, (_, space, ch) => space + ch.toUpperCase())
}

// 'rainier' -> 'R'  (for the avatar circle)
export function initial(name) {
  return String(name ?? '').trim().charAt(0).toUpperCase()
}
