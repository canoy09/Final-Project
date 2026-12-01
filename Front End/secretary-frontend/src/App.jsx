import { useMemo, useState } from 'react'
import './RegisterPatient.css'
import clinicBg from "./assets/clinic-bg.jpg";

const EMPTY = {
  firstName: '', middleName: '', lastName: '', birthDate: '', sex: 'Female', civilStatus: '',
  contact: '', email: '',
  street: '', barangay: '', city: '', province: 'Batangas',
  emergencyName: '', emergencyRelation: '', emergencyContact: '',
  bloodType: '', pregnant: '', lmp: '', allergies: '', history: '',
}

const REQUIRED = {
  firstName: 'Enter the first name.',
  lastName: 'Enter the last name.',
  birthDate: 'Select the date of birth.',
  contact: 'Enter a contact number.',
  barangay: 'Enter the barangay.',
  city: 'Enter the city or municipality.',
  province: 'Enter the province.',
  emergencyName: 'Enter the emergency contact’s name.',
  emergencyContact: 'Enter the emergency contact’s number.',
}

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const PHONE = /^(09|\+639)\d{9}$/
const today = () => new Date().toISOString().split('T')[0]

function validate(v) {
  const e = {}
  Object.entries(REQUIRED).forEach(([k, msg]) => { if (!String(v[k]).trim()) e[k] = msg })
  if (v.birthDate && v.birthDate > today()) e.birthDate = 'Date of birth cannot be in the future.'
  if (v.contact && !PHONE.test(v.contact.replace(/[\s-]/g, ''))) e.contact = 'Use a number like 09171234567.'
  if (v.emergencyContact && !PHONE.test(v.emergencyContact.replace(/[\s-]/g, ''))) e.emergencyContact = 'Use a number like 09171234567.'
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Enter a valid email, like name@example.com.'
  if (v.pregnant === 'yes' && !v.lmp) e.lmp = 'Enter the last menstrual period for a pregnant patient.'
  return e
}

const ageOf = (d) => {
  if (!d) return ''
  const b = new Date(d), n = new Date()
  let a = n.getFullYear() - b.getFullYear()
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--
  return a >= 0 ? a : ''
}

function Field({ id, label, error, required, children, wide }) {
  return (
    <div className={`rp-field${wide ? ' rp-wide' : ''}${error ? ' rp-has-error' : ''}`}>
      <label htmlFor={id}>{label}{required && <span className="rp-req" aria-hidden="true"> *</span>}</label>
      {children}
      {error && <p className="rp-error" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  )
}

export default function App() {
  const [v, setV] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [saved, setSaved] = useState(null)
  const [busy, setBusy] = useState(false)
  const [duplicate, setDuplicate] = useState(null)
  const [serverErrors, setServerErrors] = useState({})
  const [apiError, setApiError] = useState('')

  const errors = useMemo(() => validate(v), [v])
  const done = Object.keys(REQUIRED).filter((k) => String(v[k]).trim() && !errors[k]).length
  const total = Object.keys(REQUIRED).length
  const show = (k) => (touched[k] ? errors[k] || serverErrors[k] : undefined)

  const input = (k, extra = {}) => ({
    id: k, name: k, value: v[k], ...extra,
    'aria-invalid': !!show(k),
    'aria-describedby': show(k) ? `${k}-err` : undefined,
    onChange: (e) => { setDuplicate(null); setApiError(''); setServerErrors((s) => ({ ...s, [k]: undefined })); setV((p) => ({ ...p, [k]: e.target.value })) },
    onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
  })

  async function submit(e) {
    e.preventDefault()
    setTouched(Object.fromEntries(Object.keys(v).map((k) => [k, true])))
    if (Object.keys(errors).length) {
      document.getElementById(Object.keys(errors)[0])?.focus()
      return
    }
    setBusy(true)
    setApiError('')
    try {
      const res = await fetch(`${API}/api/patients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 201) {
        setSaved(data.patient)
      } else if (res.status === 409) {
        setDuplicate(data.existing?.name || `${v.firstName} ${v.lastName}`)
        if (data.existing?.patientId) setApiError(`Existing patient ID: ${data.existing.patientId}`)
      } else if (res.status === 400) {
        setServerErrors(data.errors || {})
        setApiError(data.error || 'Please check the form.')
      } else {
        setApiError(data.error || 'The server could not save this patient. Try again.')
      }
    } catch {
      setApiError('Cannot reach the server. Check that the backend is running and XAMPP MySQL is started.')
    } finally {
      setBusy(false)
    }
  }

  function reset() { setV(EMPTY); setTouched({}); setSaved(null); setDuplicate(null); setServerErrors({}); setApiError('') }

  const fullName = [v.firstName, v.middleName, v.lastName].filter(Boolean).join(' ')

  return (
    <div className="rp-page" style={{ '--rp-bg': `url("${clinicBg}")` }}>
      <header className="rp-bar">
        <div className="rp-brand">
          <span className="rp-mark">M</span>
          <div>
            <strong>Moral-Macatangay OB-GYN Clinic</strong>
            <small>Calaca, Batangas</small>
          </div>
        </div>
        <span className="rp-role">Secretary · Patient registration</span>
      </header>

      {saved ? (
        <main className="rp-main rp-main-done">
          <section className="rp-card rp-done" aria-live="polite">
            <div className="rp-done-head">
              <span className="rp-check" aria-hidden="true">✓</span>
              <div>
                <h1>Patient registered</h1>
                <p>A profile and an initial health record were created.</p>
              </div>
            </div>
            <div className="rp-id">
              <span>Patient ID</span>
              <strong>{saved.patientId}</strong>
            </div>
            <div className="rp-record">
              <dl>
                <dt>Name</dt><dd>{[saved.firstName, saved.middleName, saved.lastName].filter(Boolean).join(' ')}</dd>
                <dt>Birth date</dt><dd>{saved.birthDate} ({ageOf(saved.birthDate)} yrs)</dd>
                <dt>Civil status</dt><dd>{saved.civilStatus || 'Not recorded'}</dd>
                <dt>Contact</dt><dd>{saved.contact}{saved.email && <><br />{saved.email}</>}</dd>
                <dt>Address</dt><dd>{[saved.street, saved.barangay, saved.city, saved.province].filter(Boolean).join(', ')}</dd>
              </dl>
              <dl>
                <dt>Emergency contact</dt><dd>{saved.emergencyName}{saved.emergencyRelation && ` (${saved.emergencyRelation})`}<br />{saved.emergencyContact}</dd>
                <dt>Blood type</dt><dd>{saved.bloodType || 'Not recorded'}</dd>
                <dt>Pregnant</dt><dd>{saved.pregnant === 'yes' ? `Yes, LMP ${saved.lmp}` : saved.pregnant === 'no' ? 'No' : 'Not recorded'}</dd>
                <dt>Allergies</dt><dd>{saved.allergies || 'None recorded'}</dd>
                <dt>Medical history</dt><dd>{saved.history || 'None recorded'}</dd>
                <dt>Registered</dt><dd>{new Date(saved.createdAt).toLocaleString()}</dd>
              </dl>
            </div>
            <div className="rp-actions">
              <button className="rp-btn rp-btn-ghost" onClick={() => window.print()}>Print record</button>
              <button className="rp-btn" onClick={reset}>Register another patient</button>
            </div>
          </section>
        </main>
      ) : (
        <main className="rp-main">
          <form className="rp-card rp-form" onSubmit={submit} noValidate>
            <div className="rp-title">
              <h1>Register a new patient</h1>
              <p>For walk-in patients. Fields marked <span className="rp-req">*</span> are required.</p>
            </div>

            {duplicate && (
              <div className="rp-dup" role="alert">
                A patient named {duplicate} already exists. Open the existing record instead of creating a new one.
                {apiError && <><br />{apiError}</>}
              </div>
            )}

            {apiError && !duplicate && <div className="rp-dup" role="alert">{apiError}</div>}

            <fieldset>
              <legend>Personal details</legend>
              <div className="rp-grid">
                <Field id="firstName" label="First name" required error={show('firstName')}><input {...input('firstName')} autoComplete="off" /></Field>
                <Field id="middleName" label="Middle name"><input {...input('middleName')} autoComplete="off" /></Field>
                <Field id="lastName" label="Last name" required error={show('lastName')}><input {...input('lastName')} autoComplete="off" /></Field>
                <Field id="birthDate" label="Date of birth" required error={show('birthDate')}><input type="date" max={today()} {...input('birthDate')} /></Field>
                <Field id="sex" label="Sex">
                  <input id="sex" value="Female" readOnly tabIndex={-1} className="rp-locked" aria-label="Sex: Female (all patients are women)" />
                </Field>
                <Field id="civilStatus" label="Civil status">
                  <select {...input('civilStatus')}><option value="">Select</option><option>Single</option><option>Married</option><option>Widowed</option><option>Separated</option></select>
                </Field>
                <Field id="contact" label="Contact number" required error={show('contact')}><input type="tel" placeholder="09171234567" {...input('contact')} /></Field>
                <Field id="email" label="Email" error={show('email')} wide><input type="email" placeholder="Optional" {...input('email')} /></Field>
              </div>
            </fieldset>

            <fieldset>
              <legend>Address</legend>
              <div className="rp-grid">
                <Field id="street" label="House no. / street" wide><input {...input('street')} /></Field>
                <Field id="barangay" label="Barangay" required error={show('barangay')}><input {...input('barangay')} /></Field>
                <Field id="city" label="City / municipality" required error={show('city')}><input {...input('city')} placeholder="e.g. Calaca" /></Field>
                <Field id="province" label="Province" required error={show('province')}><input {...input('province')} /></Field>
              </div>
            </fieldset>

            <fieldset>
              <legend>Emergency contact</legend>
              <div className="rp-grid">
                <Field id="emergencyName" label="Full name" required error={show('emergencyName')}><input {...input('emergencyName')} /></Field>
                <Field id="emergencyRelation" label="Relationship"><input {...input('emergencyRelation')} placeholder="e.g. Husband" /></Field>
                <Field id="emergencyContact" label="Contact number" required error={show('emergencyContact')}><input type="tel" placeholder="09171234567" {...input('emergencyContact')} /></Field>
              </div>
            </fieldset>

            <fieldset>
              <legend>Initial health record</legend>
              <div className="rp-grid">
                <Field id="bloodType" label="Blood type">
                  <select {...input('bloodType')}><option value="">Unknown</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map((b) => <option key={b}>{b}</option>)}</select>
                </Field>
                <Field id="pregnant" label="Currently pregnant?">
                  <select {...input('pregnant')}><option value="">Not sure</option><option value="yes">Yes</option><option value="no">No</option></select>
                </Field>
                <Field id="lmp" label="Last menstrual period" error={show('lmp')}><input type="date" max={today()} {...input('lmp')} /></Field>
                <Field id="allergies" label="Allergies" wide><input {...input('allergies')} placeholder="Medicines, food, latex. Leave blank if none." /></Field>
                <Field id="history" label="Medical history and notes" wide><textarea rows="3" {...input('history')} placeholder="Past conditions, surgeries, previous pregnancies." /></Field>
              </div>
            </fieldset>

            <div className="rp-actions">
              <button type="button" className="rp-btn rp-btn-ghost" onClick={reset}>Clear form</button>
              <button type="submit" className="rp-btn" disabled={busy}>{busy ? 'Registering…' : 'Register patient'}</button>
            </div>
          </form>

          <aside className="rp-card rp-side" aria-label="Registration summary">
            <h2>New patient</h2>
            <p className="rp-side-name">{fullName || 'Name not entered yet'}</p>
            <ul className="rp-side-list">
              <li><span>Age</span>{ageOf(v.birthDate) !== '' ? `${ageOf(v.birthDate)} years` : '—'}</li>
              <li><span>Contact</span>{v.contact || '—'}</li>
              <li><span>Barangay</span>{v.barangay || '—'}</li>
            </ul>
            <div className="rp-progress">
              <div className="rp-progress-label"><span>Required fields</span><strong>{done} of {total}</strong></div>
              <div className="rp-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax={total} aria-valuenow={done}>
                <div style={{ width: `${(done / total) * 100}%` }} />
              </div>
            </div>
            <p className="rp-side-note">A unique patient ID is generated when you register. The system checks for an existing record with the same name and birth date first.</p>
          </aside>
        </main>
      )}
    </div>
  )
}