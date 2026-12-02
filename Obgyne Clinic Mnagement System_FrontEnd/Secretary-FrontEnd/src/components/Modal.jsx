import { useEffect, useRef } from 'react'

// Accessible dialog: Esc closes, focus is trapped inside and restored on close,
// page scroll is locked while open. Render it OUTSIDE any .rp-card (cards use
// backdrop-filter, which would trap position:fixed).
export default function Modal({ title, onClose, children, footer, wide = false, busy = false }) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    const previous = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const node = ref.current
    const focusables = () =>
      [...node.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !el.disabled && el.offsetParent !== null,
      )
    const first = node.querySelector('[data-autofocus]') || focusables()[0]
    first?.focus()

    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current() }
      if (e.key === 'Tab') {
        const items = focusables()
        if (!items.length) return
        const a = items[0], z = items[items.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="md-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className={`md-modal${wide ? ' md-modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="md-modal-head">
          <h2>{title}</h2>
          <button type="button" className="md-x" onClick={onClose} disabled={busy} aria-label="Close dialog">×</button>
        </div>
        <div className="md-modal-body">{children}</div>
        {footer && <div className="md-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}
