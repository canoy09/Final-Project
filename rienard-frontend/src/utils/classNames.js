// Joins class names and skips anything falsy.
//   cx('slot', isSelected && 'is-selected', !available && 'is-off')  ->  'slot is-selected'
export function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}
