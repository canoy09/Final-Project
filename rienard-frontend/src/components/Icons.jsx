// Small line icons (24x24, they take the text colour). Decorative, so they are hidden from screen readers.
function Icon({ children, size = 20 }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
    >
      {children}
    </svg>
  )
}

export const LogoutIcon = () => (
  <Icon size={18}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></Icon>
)

export const CalendarPlusIcon = () => (
  <Icon size={26}><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M8 2v4M16 2v4M3 10h18M12 13v6M9 16h6" /></Icon>
)

export const CalendarCheckIcon = () => (
  <Icon size={26}><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M8 2v4M16 2v4M3 10h18m-9 6 2 2 4-4" /></Icon>
)

export const ArrowIcon = () => (
  <Icon size={18}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
)
