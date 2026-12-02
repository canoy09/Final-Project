import { Fragment, useEffect, useMemo, useState } from 'react'
import { api, qs } from '../api.js'
import { peso, localDate, addDays, fmtDate, fmtDateTime } from '../format.js'
import StockBadge from '../components/StockBadge.jsx'

const PAGE_SIZE = 15

const monthStart = () => { const d = new Date(); return localDate(new Date(d.getFullYear(), d.getMonth(), 1)) }
const PRESETS = [
  { key: 'today', label: 'Today', range: () => [localDate(), localDate()] },
  { key: '7d', label: 'Last 7 days', range: () => [addDays(localDate(), -6), localDate()] },
  { key: 'month', label: 'This month', range: () => [monthStart(), localDate()] },
  { key: 'all', label: 'All time', range: () => ['', ''] },
]

export default function SalesRecords() {
  const [preset, setPreset] = useState('month')
  const [[from, to], setRange] = useState(() => PRESETS[2].range())
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState('transactions')
  const [open, setOpen] = useState(() => new Set())

  const [result, setResult] = useState({ key: '', report: null, list: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1) }, 250)
    return () => clearTimeout(t)
  }, [search])

  const rangeError = from && to && from > to ? 'The end date cannot be before the start date.' : ''
  const requestKey = `${from}|${to}|${debounced}|${page}|${reloadKey}`

  useEffect(() => {
    if (rangeError) return undefined
    const c = new AbortController()
    Promise.all([
      api(`/api/sales${qs({ from, to })}`, { signal: c.signal }),
      api(`/api/payments${qs({ from, to, search: debounced, page, limit: PAGE_SIZE })}`, { signal: c.signal }),
    ])
      .then(([report, list]) => { setResult({ key: requestKey, report, list, error: '' }); setOpen(new Set()) })
      .catch((e) => { if (e.name !== 'AbortError') setResult({ key: requestKey, report: null, list: null, error: e.message }) })
    return () => c.abort()
  }, [from, to, debounced, page, rangeError, requestKey])

  // "loading" = the latest response does not belong to the current filters yet
  const loading = !rangeError && result.key !== requestKey
  const current = result.key === requestKey ? result : null
  const report = current?.report || null
  const list = current?.list || null
  const error = current?.error || ''

  function pick(p) {
    setPreset(p.key); setRange(p.range()); setPage(1)
  }
  function manual(which, value) {
    setPreset('custom'); setPage(1)
    setRange(([f, t]) => (which === 'from' ? [value, t] : [f, value]))
  }
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const daily = useMemo(() => report?.daily || [], [report])
  const maxDaily = useMemo(() => Math.max(1, ...daily.map((d) => d.revenue)), [daily])
  const bars = daily.slice(-31)
  const payments = list?.payments || []
  const pg = list?.pagination
  const periodLabel = !from && !to ? 'All time' : `${fmtDate(from) || 'Start'} – ${fmtDate(to) || 'Today'}`

  return (
    <main className="md-wrap">
      <section className="rp-card md-panel" aria-labelledby="sales-title">
        <div className="md-panel-head">
          <div className="rp-title">
            <h1 id="sales-title">Sales records</h1>
            <p>Medicine sales, items sold, and the stock remaining. <span className="md-period">{periodLabel}</span></p>
          </div>
          <button type="button" className="rp-btn rp-btn-ghost" onClick={() => window.print()}>Print report</button>
        </div>

        <div className="md-filters">
          <div className="md-chips" role="group" aria-label="Date presets">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" className={`md-chip${preset === p.key ? ' is-on' : ''}`} aria-pressed={preset === p.key} onClick={() => pick(p)}>{p.label}</button>
            ))}
          </div>
          <div className="md-dates">
            <div className={`rp-field${rangeError ? ' rp-has-error' : ''}`}>
              <label htmlFor="from">From</label>
              <input id="from" type="date" max={to || localDate()} value={from} onChange={(e) => manual('from', e.target.value)} />
            </div>
            <div className={`rp-field${rangeError ? ' rp-has-error' : ''}`}>
              <label htmlFor="to">To</label>
              <input id="to" type="date" min={from || undefined} max={localDate()} value={to} onChange={(e) => manual('to', e.target.value)} />
            </div>
          </div>
        </div>
        {rangeError && <p className="rp-error" role="alert">{rangeError}</p>}

        {error && (
          <div className="md-alert md-alert-error" role="alert">
            {error} <button type="button" className="md-link" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
          </div>
        )}

        <div className="md-stats md-stats-3">
          <div className="md-stat"><span>Total sales</span><strong>{report ? peso(report.summary.revenue) : '—'}</strong></div>
          <div className="md-stat"><span>Transactions</span><strong>{report ? report.summary.transactions : '—'}</strong></div>
          <div className="md-stat"><span>Items sold</span><strong>{report ? report.summary.itemsSold : '—'}</strong></div>
        </div>

        {bars.length > 1 && (
          <figure className="md-chart" aria-label="Daily sales">
            <figcaption>Daily sales</figcaption>
            <div className="md-bars">
              {bars.map((d) => (
                <div key={d.day} className="md-bar" title={`${fmtDate(d.day)}: ${peso(d.revenue)} (${d.transactions} transactions)`}>
                  <span style={{ height: `${Math.max((d.revenue / maxDaily) * 100, 4)}%` }} />
                  <small>{d.day.slice(8)}</small>
                </div>
              ))}
            </div>
          </figure>
        )}

        <div className="md-tabs" role="tablist" aria-label="Sales views">
          <button role="tab" id="tab-tx" aria-selected={tab === 'transactions'} aria-controls="panel-tx" className={tab === 'transactions' ? 'is-on' : ''} onClick={() => setTab('transactions')}>Transactions</button>
          <button role="tab" id="tab-items" aria-selected={tab === 'items'} aria-controls="panel-items" className={tab === 'items' ? 'is-on' : ''} onClick={() => setTab('items')}>Items sold &amp; remaining stock</button>
        </div>

        {tab === 'transactions' && (
          <div role="tabpanel" id="panel-tx" aria-labelledby="tab-tx" className="md-print-block">
            <div className="rp-field md-search md-search-inline">
              <label htmlFor="tx-search" className="md-sr">Search transactions</label>
              <input id="tx-search" type="search" placeholder="Search receipt no. or patient…" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
            </div>
            <div className="md-table-wrap">
              <table className="md-table md-responsive">
                <thead><tr><th>Receipt</th><th>Date &amp; time</th><th>Patient</th><th className="md-num">Items</th><th className="md-num">Total</th><th className="md-num">Paid</th><th className="md-num">Change</th></tr></thead>
                <tbody>
                  {loading && [0, 1, 2, 3].map((i) => <tr key={i} className="md-skel-row"><td colSpan={7}><div className="md-skel" /></td></tr>)}
                  {!loading && !error && payments.length === 0 && (
                    <tr><td colSpan={7} className="md-empty-cell">No sales found for this period{debounced ? ' and search' : ''}.</td></tr>
                  )}
                  {!loading && payments.map((p) => {
                    const isOpen = open.has(p.id)
                    return (
                      <Fragment key={p.id}>
                        <tr className={`md-tx${isOpen ? ' is-open' : ''}`}>
                          <td data-label="Receipt">
                            <button type="button" className="md-expand" aria-expanded={isOpen} onClick={() => toggle(p.id)}>
                              <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {p.receiptNo}
                            </button>
                          </td>
                          <td data-label="Date & time">{fmtDateTime(p.paidAt)}</td>
                          <td data-label="Patient">{p.patientName || 'Unknown patient'}<small className="md-sub">{p.patientCode}</small></td>
                          <td data-label="Items" className="md-num">{p.itemCount}</td>
                          <td data-label="Total" className="md-num"><strong>{peso(p.totalAmount)}</strong></td>
                          <td data-label="Paid" className="md-num">{peso(p.amountPaid)}</td>
                          <td data-label="Change" className="md-num">{peso(p.changeAmount)}</td>
                        </tr>
                        {isOpen && (
                          <tr className="md-detail">
                            <td colSpan={7}>
                              <ul className="md-detail-list">
                                {p.items.map((it) => (
                                  <li key={it.id}><span>{it.medicineName}</span><span>{it.quantity} × {peso(it.unitPrice)}</span><strong>{peso(it.lineTotal)}</strong></li>
                                ))}
                              </ul>
                              {p.notes && <p className="md-note-line">Note: {p.notes}</p>}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {pg && pg.pages > 1 && (
              <nav className="md-pager" aria-label="Pagination">
                <button type="button" className="md-mini" disabled={pg.page <= 1} onClick={() => setPage((p) => p - 1)}>← Previous</button>
                <span>Page {pg.page} of {pg.pages} · {pg.total} transactions</span>
                <button type="button" className="md-mini" disabled={pg.page >= pg.pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
              </nav>
            )}
          </div>
        )}

        {tab === 'items' && (
          <div role="tabpanel" id="panel-items" aria-labelledby="tab-items" className="md-print-block">
            <div className="md-table-wrap">
              <table className="md-table md-responsive">
                <thead><tr><th>Medicine</th><th className="md-num">Quantity sold</th><th className="md-num">Sales</th><th className="md-num">Remaining stock</th><th>Status</th></tr></thead>
                <tbody>
                  {loading && [0, 1, 2].map((i) => <tr key={i} className="md-skel-row"><td colSpan={5}><div className="md-skel" /></td></tr>)}
                  {!loading && !error && (report?.items.length ?? 0) === 0 && (
                    <tr><td colSpan={5} className="md-empty-cell">No medicines were sold in this period.</td></tr>
                  )}
                  {!loading && report?.items.map((i) => (
                    <tr key={i.medicineId}>
                      <td data-label="Medicine"><strong>{i.medicineName}</strong>{!i.isActive && <small className="md-sub">Archived</small>}</td>
                      <td data-label="Quantity sold" className="md-num">{i.quantitySold} {i.unit}</td>
                      <td data-label="Sales" className="md-num">{peso(i.revenue)}</td>
                      <td data-label="Remaining stock" className="md-num"><strong>{i.remainingStock}</strong></td>
                      <td data-label="Status"><StockBadge status={i.stockStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
