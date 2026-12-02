import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, qs } from '../api.js'
import { peso, toCents, fmtDateTime } from '../format.js'
import Modal from '../components/Modal.jsx'
import StockBadge from '../components/StockBadge.jsx'

const QUICK_AMOUNTS = [100, 200, 500, 1000]
const MONEY = /^\d{1,8}(\.\d{0,2})?$/

/* ------------------------------ patient picker ------------------------------ */
function PatientPicker({ patient, onSelect, error }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [problem, setProblem] = useState('')
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      setProblem('')
      try {
        const data = await api(`/api/patients${qs({ search: query, limit: 8 })}`, { signal: controller.signal })
        setResults(data.patients)
        setActive(-1)
      } catch (err) {
        if (err.name !== 'AbortError') { setResults([]); setProblem(err.message) }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 220)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, open])

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function choose(p) { onSelect(p); setOpen(false); setQuery('') }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' && open && active >= 0 && results[active]) { e.preventDefault(); choose(results[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  if (patient) {
    return (
      <div className="md-patient-chip">
        <span className="md-avatar" aria-hidden="true">{patient.firstName?.[0]}{patient.lastName?.[0]}</span>
        <div>
          <strong>{patient.fullName}</strong>
          <small>{patient.patientId} · {patient.contact}</small>
        </div>
        <button type="button" className="md-link" onClick={() => onSelect(null)}>Change</button>
      </div>
    )
  }

  return (
    <div className={`rp-field${error ? ' rp-has-error' : ''}`} ref={boxRef}>
      <label htmlFor="patientSearch">Search patient by name, patient ID, or contact number</label>
      <div className="md-combo">
        <input
          id="patientSearch" role="combobox" aria-expanded={open} aria-controls="patientList" aria-autocomplete="list"
          autoComplete="off" placeholder="e.g. Santos, OBG-2026-000012, 0917…"
          value={query} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        />
        {open && (
          <ul className="md-combo-list" id="patientList" role="listbox">
            {loading && <li className="md-combo-note">Searching…</li>}
            {!loading && problem && <li className="md-combo-note md-err">{problem}</li>}
            {!loading && !problem && results.length === 0 && (
              <li className="md-combo-note">{query ? 'No registered patient matches. Register the patient first.' : 'No patients registered yet.'}</li>
            )}
            {!loading && results.map((p, i) => (
              <li key={p.id} role="option" aria-selected={i === active}
                  className={i === active ? 'is-active' : ''}
                  onMouseDown={(e) => { e.preventDefault(); choose(p) }} onMouseEnter={() => setActive(i)}>
                <strong>{p.fullName}</strong>
                <small>{p.patientId} · {p.contact}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p className="rp-error" role="alert">{error}</p>}
    </div>
  )
}

/* --------------------------------- receipt --------------------------------- */
function Receipt({ payment, onNew }) {
  return (
    <main className="rp-main rp-main-done">
      <section className="rp-card rp-done md-receipt" aria-live="polite">
        <div className="rp-done-head">
          <span className="rp-check" aria-hidden="true">✓</span>
          <div>
            <h1>Payment recorded</h1>
            <p>Stock has been updated automatically.</p>
          </div>
        </div>
        <div className="rp-id">
          <span>Receipt no.</span>
          <strong>{payment.receiptNo}</strong>
        </div>
        <dl className="md-receipt-meta">
          <div><dt>Patient</dt><dd>{payment.patientName}<small>{payment.patientCode}</small></dd></div>
          <div><dt>Date</dt><dd>{fmtDateTime(payment.paidAt)}</dd></div>
        </dl>
        <div className="md-table-wrap">
          <table className="md-table md-table-compact">
            <thead><tr><th>Medicine</th><th className="md-num">Price</th><th className="md-num">Qty</th><th className="md-num">Amount</th></tr></thead>
            <tbody>
              {payment.items.map((it) => (
                <tr key={it.id}>
                  <td>{it.medicineName}</td>
                  <td className="md-num">{peso(it.unitPrice)}</td>
                  <td className="md-num">{it.quantity}</td>
                  <td className="md-num">{peso(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="md-totals">
          <div><dt>Total</dt><dd>{peso(payment.totalAmount)}</dd></div>
          <div><dt>Amount paid</dt><dd>{peso(payment.amountPaid)}</dd></div>
          <div className="md-totals-strong"><dt>Change</dt><dd>{peso(payment.changeAmount)}</dd></div>
        </dl>
        {payment.notes && <p className="md-note-line">Note: {payment.notes}</p>}
        <div className="rp-actions">
          <button className="rp-btn rp-btn-ghost" onClick={() => window.print()}>Print receipt</button>
          <button className="rp-btn" onClick={onNew} data-autofocus>New payment</button>
        </div>
      </section>
    </main>
  )
}

/* ---------------------------------- page ----------------------------------- */
export default function MedicinePayment({ notify }) {
  const [meds, setMeds] = useState([])
  const [medsLoading, setMedsLoading] = useState(true)
  const [medsError, setMedsError] = useState('')
  const [medQuery, setMedQuery] = useState('')

  const [patient, setPatient] = useState(null)
  const [cart, setCart] = useState([]) // [{ id, qty: '2' }]
  const [paid, setPaid] = useState('')
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [modalError, setModalError] = useState('')
  const [shortages, setShortages] = useState([])
  const [receipt, setReceipt] = useState(null)

  const [medsTick, setMedsTick] = useState(0)
  const loadMeds = useCallback(() => setMedsTick((t) => t + 1), []) // call to refresh the list

  useEffect(() => {
    let live = true
    api('/api/medicines')
      .then((data) => { if (live) { setMeds(data.medicines); setMedsError('') } })
      .catch((err) => { if (live) setMedsError(err.message) })
      .finally(() => { if (live) setMedsLoading(false) })
    return () => { live = false }
  }, [medsTick])

  const medsById = useMemo(() => new Map(meds.map((m) => [m.id, m])), [meds])

  const visibleMeds = useMemo(() => {
    const q = medQuery.trim().toLowerCase()
    return q ? meds.filter((m) => `${m.name} ${m.genericName || ''}`.toLowerCase().includes(q)) : meds
  }, [meds, medQuery])

  const lines = useMemo(() => cart.map((c) => {
    const med = medsById.get(c.id)
    const n = /^\d+$/.test(c.qty) ? Number(c.qty) : NaN // numeric quantity (c.qty stays the typed text)
    let error = ''
    if (!med) error = 'This medicine is no longer available.'
    else if (!Number.isInteger(n) || n < 1) error = 'Enter a whole number of 1 or more.'
    else if (n > med.quantity) error = med.quantity === 0 ? 'Out of stock.' : `Only ${med.quantity} ${med.unit} in stock.`
    const lineCents = med && Number.isInteger(n) && n > 0 ? toCents(med.price) * n : 0
    return { ...c, med, n, error, lineCents }
  }), [cart, medsById])

  const totalCents = lines.reduce((s, l) => s + l.lineCents, 0)
  const itemCount = lines.reduce((s, l) => s + (Number.isInteger(l.n) ? l.n : 0), 0)
  const paidValid = MONEY.test(paid) && paid !== ''
  const paidCents = paidValid ? toCents(paid) : 0
  const diff = paidCents - totalCents

  const blocker = !patient ? 'Select the patient first.'
    : cart.length === 0 ? 'Add at least one medicine.'
    : lines.some((l) => l.error) ? 'Fix the quantities marked in the list.'
    : !paidValid ? 'Enter the amount paid.'
    : diff < 0 ? `Amount paid is short by ${peso(-diff / 100)}.`
    : ''

  function addMed(med) {
    setShortages([])
    setCart((c) => {
      const found = c.find((x) => x.id === med.id)
      if (!found) return [...c, { id: med.id, qty: '1' }]
      return c.map((x) => (x.id === med.id ? { ...x, qty: String(Math.min((Number(x.qty) || 0) + 1, Math.max(med.quantity, 1))) } : x))
    })
  }
  const setQty = (id, qty) => setCart((c) => c.map((x) => (x.id === id ? { ...x, qty } : x)))
  const removeLine = (id) => setCart((c) => c.filter((x) => x.id !== id))

  function reset() {
    setPatient(null); setCart([]); setPaid(''); setNotes(''); setTouched(false)
    setShortages([]); setReceipt(null); setModalError(''); setConfirmOpen(false)
  }

  function review() {
    setTouched(true)
    if (blocker) return
    setModalError('')
    setConfirmOpen(true)
  }

  async function submit() {
    setBusy(true)
    setModalError('')
    try {
      const data = await api('/api/payments', {
        method: 'POST',
        body: {
          patientId: patient.id,
          items: lines.map((l) => ({ medicineId: l.id, quantity: l.n })),
          amountPaid: Number(paid),
          notes: notes.trim() || undefined,
        },
      })
      setConfirmOpen(false)
      setReceipt(data.payment)
      notify('success', `Payment ${data.payment.receiptNo} recorded.`)
      loadMeds()
    } catch (err) {
      if (err.status === 409 && err.data.shortages) {
        setConfirmOpen(false)
        setShortages(err.data.shortages)
        notify('error', 'Some medicines no longer have enough stock. Quantities were not saved.')
        loadMeds()
      } else if (err.status === 404 && err.data.unavailable) {
        setConfirmOpen(false)
        notify('error', err.message)
        loadMeds()
      } else {
        setModalError(err.fieldErrors?.amountPaid || err.fieldErrors?.patientId || err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  if (receipt) {
    return <Receipt payment={receipt} onNew={reset} />
  }

  return (
    <>
      <main className="rp-main">
        <section className="rp-card rp-form" aria-labelledby="pay-title">
          <div className="rp-title">
            <h1 id="pay-title">Medicine payment</h1>
            <p>Bayad sa gamot: choose the patient, add the medicines, then collect the payment.</p>
          </div>

          {shortages.length > 0 && (
            <div className="md-alert md-alert-warn" role="alert">
              <strong>Not enough stock</strong>
              <ul>
                {shortages.map((s) => (
                  <li key={s.medicineId}>{s.name}: requested {s.requested}, only {s.available} available.</li>
                ))}
              </ul>
              Please lower these quantities. Nothing was charged.
            </div>
          )}

          <fieldset>
            <legend>1. Patient</legend>
            <PatientPicker patient={patient} onSelect={setPatient} error={touched && !patient ? 'Select the patient who is paying.' : ''} />
          </fieldset>

          <fieldset>
            <legend>2. Medicines</legend>
            {medsError ? (
              <div className="md-alert md-alert-error" role="alert">
                {medsError} <button type="button" className="md-link" onClick={() => { setMedsLoading(true); loadMeds() }}>Try again</button>
              </div>
            ) : (
              <>
                <div className="rp-field">
                  <label htmlFor="medSearch">Find a medicine</label>
                  <input id="medSearch" placeholder="Search by name…" value={medQuery} onChange={(e) => setMedQuery(e.target.value)} autoComplete="off" />
                </div>
                <ul className="md-pick-list" aria-label="Available medicines">
                  {medsLoading && [0, 1, 2].map((i) => <li key={i} className="md-skel" aria-hidden="true" />)}
                  {!medsLoading && visibleMeds.length === 0 && (
                    <li className="md-empty-row">{meds.length === 0 ? 'No medicines in the inventory yet. Add some in the Inventory tab.' : 'No medicine matches your search.'}</li>
                  )}
                  {!medsLoading && visibleMeds.map((m) => {
                    const inCart = cart.find((c) => c.id === m.id)
                    return (
                      <li key={m.id}>
                        <button type="button" className="md-pick" disabled={m.quantity === 0} onClick={() => addMed(m)}>
                          <span className="md-pick-main">
                            <strong>{m.name}</strong>
                            <small>{peso(m.price)} per {m.unit} · {m.quantity} left</small>
                          </span>
                          <StockBadge status={m.stockStatus} />
                          <span className="md-pick-add">{inCart ? `Added ×${inCart.qty || 0}` : '+ Add'}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>3. Items to pay</legend>
            {lines.length === 0 ? (
              <p className="md-empty-row">{touched ? 'Add at least one medicine from the list above.' : 'Medicines you add will appear here.'}</p>
            ) : (
              <ul className="md-cart">
                {lines.map((l) => (
                  <li key={l.id} className={l.error ? 'has-warning' : ''}>
                    <div className="md-cart-name">
                      <strong>{l.med?.name || 'Unavailable medicine'}</strong>
                      {l.med && <small>{peso(l.med.price)} per {l.med.unit} · {l.med.quantity} in stock</small>}
                    </div>
                    <div className="md-stepper">
                      <button type="button" aria-label={`Decrease ${l.med?.name} quantity`} onClick={() => setQty(l.id, String(Math.max((Number(l.qty) || 1) - 1, 1)))} disabled={!l.med}>−</button>
                      <input
                        inputMode="numeric" aria-label={`Quantity of ${l.med?.name}`} aria-invalid={!!l.error}
                        value={l.qty} onChange={(e) => setQty(l.id, e.target.value.replace(/[^\d]/g, '').slice(0, 5))}
                      />
                      <button type="button" aria-label={`Increase ${l.med?.name} quantity`} onClick={() => setQty(l.id, String((Number(l.qty) || 0) + 1))} disabled={!l.med || (Number(l.qty) || 0) >= l.med.quantity}>+</button>
                    </div>
                    <span className="md-cart-total">{peso(l.lineCents / 100)}</span>
                    <button type="button" className="md-icon-btn" onClick={() => removeLine(l.id)} aria-label={`Remove ${l.med?.name || 'item'}`}>×</button>
                    {l.error && <p className="md-warn-line" role="alert">⚠ {l.error}</p>}
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </section>

        <aside className="rp-card rp-side" aria-label="Payment summary">
          <h2>Payment summary</h2>
          <p className="rp-side-name">{patient ? patient.fullName : 'No patient selected'}</p>
          <ul className="rp-side-list">
            <li><span>Medicines</span>{lines.length}</li>
            <li><span>Total quantity</span>{itemCount}</li>
          </ul>

          <div className="md-total">
            <span>Total to pay</span>
            <strong>{peso(totalCents / 100)}</strong>
          </div>

          <div className={`rp-field${touched && cart.length > 0 && (!paidValid || diff < 0) ? ' rp-has-error' : ''}`}>
            <label htmlFor="amountPaid">Amount paid (₱)</label>
            <input
              id="amountPaid" inputMode="decimal" placeholder="0.00" value={paid} autoComplete="off"
              onChange={(e) => { const v = e.target.value; if (v === '' || MONEY.test(v)) setPaid(v) }}
            />
          </div>
          <div className="md-quick" role="group" aria-label="Quick amounts">
            <button type="button" onClick={() => setPaid((totalCents / 100).toFixed(2))} disabled={totalCents === 0}>Exact</button>
            {QUICK_AMOUNTS.map((a) => <button type="button" key={a} onClick={() => setPaid(String(a))}>{peso(a).replace('.00', '')}</button>)}
          </div>

          <div className={`md-change ${paidValid && totalCents > 0 ? (diff >= 0 ? 'ok' : 'short') : ''}`} aria-live="polite">
            <span>{diff < 0 && paidValid ? 'Still short' : 'Change'}</span>
            <strong>{paidValid && totalCents > 0 ? peso(Math.abs(diff) / 100) : '—'}</strong>
          </div>

          <div className="rp-field">
            <label htmlFor="notes">Notes (optional)</label>
            <input id="notes" maxLength={255} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. as prescribed by Dr. Moral" />
          </div>

          <button type="button" className="rp-btn md-block" onClick={review} aria-disabled={!!blocker}>Review payment</button>
          {touched && blocker && <p className="md-hint" role="alert">{blocker}</p>}
          {(patient || cart.length > 0) && (
            <button type="button" className="md-link md-center" onClick={reset}>Clear everything</button>
          )}
        </aside>
      </main>

      {confirmOpen && (
        <Modal
          title="Review and confirm payment" busy={busy} onClose={() => !busy && setConfirmOpen(false)}
          footer={(
            <>
              <button type="button" className="rp-btn rp-btn-ghost" onClick={() => setConfirmOpen(false)} disabled={busy}>Go back</button>
              <button type="button" className="rp-btn" onClick={submit} disabled={busy} data-autofocus>{busy ? 'Saving…' : `Confirm ${peso(totalCents / 100)}`}</button>
            </>
          )}
        >
          <p className="md-confirm-patient"><span>Patient</span><strong>{patient.fullName}</strong><small>{patient.patientId}</small></p>
          <div className="md-table-wrap">
            <table className="md-table md-table-compact">
              <thead><tr><th>Medicine</th><th className="md-num">Qty</th><th className="md-num">Amount</th></tr></thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.id}><td>{l.med.name}</td><td className="md-num">{l.n}</td><td className="md-num">{peso(l.lineCents / 100)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="md-totals">
            <div><dt>Total</dt><dd>{peso(totalCents / 100)}</dd></div>
            <div><dt>Amount paid</dt><dd>{peso(paidCents / 100)}</dd></div>
            <div className="md-totals-strong"><dt>Change</dt><dd>{peso(diff / 100)}</dd></div>
          </dl>
          {modalError && <div className="md-alert md-alert-error" role="alert">{modalError}</div>}
        </Modal>
      )}
    </>
  )
}
