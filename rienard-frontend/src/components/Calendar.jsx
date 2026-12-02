import { formatLongDate, formatMonth, monthCells, todayStr } from '../lib/dates.js'
import { cx } from '../utils/index.js'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Month calendar used by both the booking page and the schedule page.
//   getDay(dateStr) -> { disabled, tone, caption, hint }
//     tone: 'available' | 'full' | 'closed' | 'muted' | 'has' | 'plain'
//     caption: tiny text under the number (e.g. "Full")   hint: extra text for screen readers
export default function Calendar({ month, onMonthChange, canPrev, canNext, selected, onSelect, getDay, busy }) {
  const today = todayStr()
  const cells = monthCells(month)

  return (
    <div className="cal" aria-busy={busy}>
      <div className="cal-head">
        <button type="button" className="icon-btn" aria-label="Previous month" disabled={!canPrev} onClick={() => onMonthChange(-1)}>‹</button>
        <h2 className="cal-title" aria-live="polite">{formatMonth(month)}</h2>
        <button type="button" className="icon-btn" aria-label="Next month" disabled={!canNext} onClick={() => onMonthChange(1)}>›</button>
      </div>

      <div className="cal-grid">
        {WEEKDAYS.map((w) => <div key={w} className="cal-dow" aria-hidden="true">{w}</div>)}

        {cells.map((date, i) => {
          if (!date) return <div key={`gap-${i}`} />
          const info = getDay(date)
          const isSelected = date === selected
          const label = [formatLongDate(date), info.hint].filter(Boolean).join(', ')
          return (
            <button
              key={date}
              type="button"
              className={cx('cal-day', `tone-${info.tone}`, isSelected && 'is-selected', date === today && 'is-today')}
              disabled={info.disabled}
              aria-pressed={isSelected}
              aria-label={label}
              onClick={() => onSelect(date)}
            >
              <span className="cal-num">{Number(date.slice(8))}</span>
              {info.caption && <span className="cal-cap">{info.caption}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
