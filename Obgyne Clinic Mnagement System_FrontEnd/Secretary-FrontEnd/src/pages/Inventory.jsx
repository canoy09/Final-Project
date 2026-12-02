import { useCallback, useEffect, useState } from 'react'
import { api, qs } from '../api.js'
import { peso, fmtDateTime } from '../format.js'
import Modal from '../components/Modal.jsx'
import StockBadge from '../components/StockBadge.jsx'

const Ic = ({ children }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

const UNITS = ['tablet', 'capsule', 'bottle', 'box', 'sachet', 'vial', 'ampule', 'tube', 'pcs']
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'In stock' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
]
const MONEY = /^\d{1,8}(\.\d{1,2})?$/
const WHOLE = /^\d{1,7}$/

const EMPTY_FORM = { name: '', genericName: '', unit: 'tablet', price: '', quantity: '', reorderLevel: '10' }

function validateForm(f, editing) {
  const e = {}
  if (!f.name.trim()) e.name = 'Enter the medicine name.'
  else if (f.name.trim().length > 120) e.name = 'Name must not exceed 120 characters.'
  if (!f.unit.trim()) e.unit = 'Enter a unit, such as tablet or bottle.'
  if (!MONEY.test(String(f.price).trim())) e.price = 'Enter a price like 12.50.'
  if (!editing && f.quantity === '') e.quantity = 'Enter the opening stock (0 if none).'
  else if (f.quantity !== '' && !WHOLE.test(String(f.quantity))) e.quantity = 'Use a whole number, 0 or more.'
  if (f.reorderLevel !== '' && !WHOLE.test(String(f.reorderLevel))) e.reorderLevel = 'Use a whole number, 0 or more.'
  return e
}

/* ------------------------------- add / edit ------------------------------- */
function MedicineFormModal({ medicine, onClose, onSaved, notify }) {
  const editing = !!medicine
  const [f, setF] = useState(editing ? {
    name: medicine.name, genericName: medicine.genericName || '', unit: medicine.unit,
    price: String(medicine.price), quantity: String(medicine.quantity), reorderLevel: String(medicine.reorderLevel),
  } : EMPTY_FORM)
  const [touched, setTouched] = useState(false)
  const [serverErrors, setServerErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [busy, setBusy] = useState(false)

  const errors = validateForm(f, editing)
  const err = (k) => (touched ? errors[k] || serverErrors[k] : serverErrors[k])
  const bind = (k) => ({
    id: `m-${k}`, value: f[k], 'aria-invalid': !!err(k),
    onChange: (e) => { setServerErrors((s) => ({ ...s, [k]: undefined })); setApiError(''); setF((p) => ({ ...p, [k]: e.target.value })) },
  })

  async function submit(e) {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(errors).length) { document.getElementById(`m-${Object.keys(errors)[0]}`)?.focus(); return }
    setBusy(true); setApiError('')
    const body = {
      name: f.name.trim(), genericName: f.genericName.trim(), unit: f.unit.trim(),
      price: Number(f.price), quantity: f.quantity === '' ? undefined : Number(f.quantity),
      reorderLevel: f.reorderLevel === '' ? undefined : Number(f.reorderLevel),
    }
    try {
      const data = await api(editing ? `/api/medicines/${medicine.id}` : '/api/medicines', { method: editing ? 'PUT' : 'POST', body })
      notify('success', editing ? `${data.medicine.name} updated.` : `${data.medicine.name} added to inventory.`)
      onSaved()
    } catch (er) {
      setServerErrors(er.fieldErrors || {})
      setApiError(Object.keys(er.fieldErrors || {}).length ? '' : er.message)
    } finally { setBusy(false) }
  }

  return (
    <Modal
      title={editing ? 'Edit medicine' : 'Add medicine'} onClose={onClose} busy={busy}
      footer={(
        <>
          <button type="button" className="rp-btn rp-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="medicine-form" className="rp-btn" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add medicine'}</button>
        </>
      )}
    >
      <form id="medicine-form" className="md-form" onSubmit={submit} noValidate>
        {apiError && <div className="md-alert md-alert-error" role="alert">{apiError}</div>}
        <div className="rp-grid md-grid-2">
          <div className={`rp-field rp-wide-2${err('name') ? ' rp-has-error' : ''}`}>
            <label htmlFor="m-name">Medicine name <span className="rp-req">*</span></label>
            <input {...bind('name')} data-autofocus autoComplete="off" placeholder="e.g. Ferrous Sulfate 325 mg" />
            {err('name') && <p className="rp-error" role="alert">{err('name')}</p>}
          </div>
          <div className="rp-field rp-wide-2">
            <label htmlFor="m-genericName">Generic name / description</label>
            <input {...bind('genericName')} autoComplete="off" placeholder="Optional" />
          </div>
          <div className={`rp-field${err('unit') ? ' rp-has-error' : ''}`}>
            <label htmlFor="m-unit">Unit <span className="rp-req">*</span></label>
            <input {...bind('unit')} list="unit-options" autoComplete="off" />
            <datalist id="unit-options">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
            {err('unit') && <p className="rp-error" role="alert">{err('unit')}</p>}
          </div>
          <div className={`rp-field${err('price') ? ' rp-has-error' : ''}`}>
            <label htmlFor="m-price">Price per unit (₱) <span className="rp-req">*</span></label>
            <input {...bind('price')} inputMode="decimal" placeholder="0.00" autoComplete="off" />
            {err('price') && <p className="rp-error" role="alert">{err('price')}</p>}
          </div>
          <div className={`rp-field${err('quantity') ? ' rp-has-error' : ''}`}>
            <label htmlFor="m-quantity">{editing ? 'Stock on hand' : 'Opening stock'} {!editing && <span className="rp-req">*</span>}</label>
            <input {...bind('quantity')} inputMode="numeric" placeholder="0" autoComplete="off" />
            {err('quantity') && <p className="rp-error" role="alert">{err('quantity')}</p>}
            {editing && <p className="md-help">Changing this logs a manual correction. For delivered stock, use Restock.</p>}
          </div>
          <div className={`rp-field${err('reorderLevel') ? ' rp-has-error' : ''}`}>
            <label htmlFor="m-reorderLevel">Low-stock warning at</label>
            <input {...bind('reorderLevel')} inputMode="numeric" autoComplete="off" />
            {err('reorderLevel') && <p className="rp-error" role="alert">{err('reorderLevel')}</p>}
            <p className="md-help">Flagged “Low stock” when quantity is at or below this.</p>
          </div>
        </div>
      </form>
    </Modal>
  )
}

/* --------------------------------- restock -------------------------------- */
function RestockModal({ medicine, onClose, onSaved, notify }) {
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const n = WHOLE.test(qty) ? Number(qty) : 0

  async function submit(e) {
    e.preventDefault()
    if (n < 1) { setError('Enter how many units were received (1 or more).'); return }
    setBusy(true); setError('')
    try {
      await api(`/api/medicines/${medicine.id}/restock`, { method: 'POST', body: { quantity: n, note: note.trim() || undefined } })
      notify('success', `Added ${n} ${medicine.unit} to ${medicine.name}.`)
      onSaved()
    } catch (er) {
      setError(er.fieldErrors?.quantity || er.message)
    } finally { setBusy(false) }
  }

  return (
    <Modal
      title={`Restock ${medicine.name}`} onClose={onClose} busy={busy}
      footer={(
        <>
          <button type="button" className="rp-btn rp-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="restock-form" className="rp-btn" disabled={busy}>{busy ? 'Saving…' : 'Add stock'}</button>
        </>
      )}
    >
      <form id="restock-form" className="md-form" onSubmit={submit} noValidate>
        <div className="md-restock-now"><span>Current stock</span><strong>{medicine.quantity} {medicine.unit}</strong></div>
        <div className={`rp-field${error ? ' rp-has-error' : ''}`}>
          <label htmlFor="r-qty">Quantity received</label>
          <input id="r-qty" data-autofocus inputMode="numeric" value={qty} autoComplete="off" aria-invalid={!!error}
                 onChange={(e) => { setError(''); setQty(e.target.value.replace(/[^\d]/g, '').slice(0, 7)) }} />
          {error && <p className="rp-error" role="alert">{error}</p>}
        </div>
        <div className="rp-field">
          <label htmlFor="r-note">Note (optional)</label>
          <input id="r-note" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery from supplier" />
        </div>
        <div className="md-restock-now md-restock-after"><span>Stock after restock</span><strong>{medicine.quantity + n} {medicine.unit}</strong></div>
      </form>
    </Modal>
  )
}

/* --------------------------------- archive -------------------------------- */
function ArchiveModal({ medicine, onClose, onSaved, notify }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true); setError('')
    try {
      await api(`/api/medicines/${medicine.id}`, { method: 'DELETE' })
      notify('success', `${medicine.name} archived.`)
      onSaved()
    } catch (er) { setError(er.message) } finally { setBusy(false) }
  }
  return (
    <Modal title="Archive medicine?" onClose={onClose} busy={busy}
      footer={(
        <>
          <button type="button" className="rp-btn rp-btn-ghost" onClick={onClose} disabled={busy} data-autofocus>Keep it</button>
          <button type="button" className="rp-btn md-btn-danger" onClick={go} disabled={busy}>{busy ? 'Archiving…' : 'Archive'}</button>
        </>
      )}>
      <p><strong>{medicine.name}</strong> will no longer appear in the inventory or the payment screen. Past receipts and sales records are kept.</p>
      {error && <div className="md-alert md-alert-error" role="alert">{error}</div>}
    </Modal>
  )
}

/* --------------------------------- history -------------------------------- */
const MOVE_LABEL = { initial: 'Opening stock', restock: 'Restock', adjustment: 'Correction', sale: 'Sold' }

function HistoryModal({ medicine, onClose }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    api(`/api/medicines/${medicine.id}/history`)
      .then((d) => live && setRows(d.movements))
      .catch((e) => live && setError(e.message))
    return () => { live = false }
  }, [medicine.id])

  return (
    <Modal title={`Stock history · ${medicine.name}`} onClose={onClose} wide footer={<button type="button" className="rp-btn rp-btn-ghost" onClick={onClose} data-autofocus>Close</button>}>
      {error && <div className="md-alert md-alert-error" role="alert">{error}</div>}
      {!rows && !error && <div className="md-skel" aria-label="Loading" />}
      {rows && rows.length === 0 && <p className="md-empty-row">No stock movements recorded yet.</p>}
      {rows && rows.length > 0 && (
        <div className="md-table-wrap">
          <table className="md-table md-table-compact">
            <thead><tr><th>When</th><th>Type</th><th className="md-num">Change</th><th className="md-num">Stock after</th><th>Note</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDateTime(r.createdAt)}</td>
                  <td>{MOVE_LABEL[r.type]}</td>
                  <td className={`md-num ${r.change < 0 ? 'md-neg' : 'md-pos'}`}>{r.change > 0 ? `+${r.change}` : r.change}</td>
                  <td className="md-num">{r.quantityAfter}</td>
                  <td>{r.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}

/* ---------------------------------- page ---------------------------------- */
export default function Inventory({ notify }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [modal, setModal] = useState(null) // { type, med }

  const load = useCallback(async (signal) => {
    setError('')
    try {
      setData(await api(`/api/medicines${qs({ search: search.trim(), status })}`, { signal }))
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [search, status])

  useEffect(() => {
    const c = new AbortController()
    const t = setTimeout(() => load(c.signal), search ? 250 : 0)
    return () => { clearTimeout(t); c.abort() }
  }, [load, search])

  const close = () => setModal(null)
  const saved = () => { close(); load() }
  const s = data?.summary
  const meds = data?.medicines || []

  return (
    <>
      <main className="md-wrap">
        <section className="rp-card md-panel" aria-labelledby="inv-title">
          <div className="md-panel-head">
            <div className="rp-title">
              <h1 id="inv-title">Medicine inventory</h1>
              <p>Keep prices and stock up to date. Stock is deducted automatically when a payment is recorded.</p>
            </div>
            <button type="button" className="rp-btn" onClick={() => setModal({ type: 'add' })}><Ic><path d="M12 5v14M5 12h14" /></Ic> Add medicine</button>
          </div>

          <div className="md-stats">
            <div className="md-stat"><span>Medicines</span><strong>{s ? s.totalItems : '—'}</strong></div>
            <div className={`md-stat${s?.lowStock ? ' md-stat-warn' : ''}`}><span>Low stock</span><strong>{s ? s.lowStock : '—'}</strong></div>
            <div className={`md-stat${s?.outOfStock ? ' md-stat-bad' : ''}`}><span>Out of stock</span><strong>{s ? s.outOfStock : '—'}</strong></div>
            <div className="md-stat"><span>Stock value</span><strong>{s ? peso(s.stockValue) : '—'}</strong></div>
          </div>

          <div className="md-toolbar">
            <div className="rp-field md-search">
              <label htmlFor="inv-search" className="md-sr">Search medicines</label>
              <input id="inv-search" type="search" placeholder="Search medicines…" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
            </div>
            <div className="md-chips" role="group" aria-label="Filter by stock level">
              {FILTERS.map((f) => (
                <button key={f.value} type="button" className={`md-chip${status === f.value ? ' is-on' : ''}`} aria-pressed={status === f.value} onClick={() => setStatus(f.value)}>{f.label}</button>
              ))}
            </div>
          </div>

          {error && (
            <div className="md-alert md-alert-error" role="alert">
              {error} <button type="button" className="md-link" onClick={() => { setLoading(true); load() }}>Try again</button>
            </div>
          )}

          <div className="md-table-wrap">
            <table className="md-table md-responsive">
              <thead>
                <tr><th>Medicine</th><th>Unit</th><th className="md-num">Price</th><th className="md-num">Quantity</th><th>Status</th><th className="md-actions-h">Actions</th></tr>
              </thead>
              <tbody>
                {loading && [0, 1, 2, 3].map((i) => <tr key={i} className="md-skel-row"><td colSpan={6}><div className="md-skel" /></td></tr>)}
                {!loading && !error && meds.length === 0 && (
                  <tr><td colSpan={6} className="md-empty-cell">
                    {search || status !== 'all' ? 'No medicines match this filter.' : 'No medicines yet. Click “Add medicine” to start your inventory.'}
                  </td></tr>
                )}
                {!loading && meds.map((m) => (
                  <tr key={m.id} className={m.stockStatus !== 'in' ? `md-row-${m.stockStatus}` : ''}>
                    <td data-label="Medicine"><strong>{m.name}</strong>{m.genericName && <small className="md-sub">{m.genericName}</small>}</td>
                    <td data-label="Unit">{m.unit}</td>
                    <td data-label="Price" className="md-num">{peso(m.price)}</td>
                    <td data-label="Quantity" className="md-num"><strong>{m.quantity}</strong><small className="md-sub">warn at {m.reorderLevel}</small></td>
                    <td data-label="Status"><StockBadge status={m.stockStatus} /></td>
                    <td data-label="Actions">
                      <div className="md-actions">
                        <button type="button" className="md-mini md-mini-primary md-restock" onClick={() => setModal({ type: 'restock', med: m })}>
                          <Ic><path d="M12 5v14M5 12h14" /></Ic>Restock
                        </button>
                        <div className="md-seg" role="group" aria-label={`More actions for ${m.name}`}>
                          <button type="button" title="Edit" aria-label={`Edit ${m.name}`} onClick={() => setModal({ type: 'edit', med: m })}>
                            <Ic><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Ic>
                          </button>
                          <button type="button" title="Stock history" aria-label={`Stock history of ${m.name}`} onClick={() => setModal({ type: 'history', med: m })}>
                            <Ic><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Ic>
                          </button>
                          <button type="button" className="is-danger" title="Archive" aria-label={`Archive ${m.name}`} onClick={() => setModal({ type: 'archive', med: m })}>
                            <Ic><path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" /></Ic>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {modal?.type === 'add' && <MedicineFormModal onClose={close} onSaved={saved} notify={notify} />}
      {modal?.type === 'edit' && <MedicineFormModal medicine={modal.med} onClose={close} onSaved={saved} notify={notify} />}
      {modal?.type === 'restock' && <RestockModal medicine={modal.med} onClose={close} onSaved={saved} notify={notify} />}
      {modal?.type === 'archive' && <ArchiveModal medicine={modal.med} onClose={close} onSaved={saved} notify={notify} />}
      {modal?.type === 'history' && <HistoryModal medicine={modal.med} onClose={close} />}
    </>
  )
}
