import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthShell from '../components/AuthShell.jsx'
import Gobi from '../components/Gobi.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useAuth } from '../lib/auth.jsx'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MIN = 8

// 0-4 segments: length, a number, mixed case, a symbol. Shown as a hint only; the rule is MIN characters.
export function passwordStrength(pw) {
  if (!pw) return 0
  let s = pw.length >= MIN ? 1 : 0
  if (s && /\d/.test(pw)) s++
  if (s && /[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (s && /[^A-Za-z0-9]/.test(pw)) s++
  return s
}

const ErrorIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12 7.5v5.5M12 16.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

function FieldError({ id, text }) {
  if (!text) return null
  return (
    <span id={id} className="field-error">
      <ErrorIcon />
      {text}
    </span>
  )
}

export default function Register() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', acceptTerms: false })
  const [fields, setFields] = useState({})
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const strength = passwordStrength(form.password)

  const validate = () => {
    const f = {}
    if (!form.name.trim()) f.name = 'Enter your name.'
    if (!EMAIL.test(form.email.trim())) f.email = 'Enter a valid email address, like you@example.com.'
    if (form.password.length < MIN) f.password = `Use at least ${MIN} characters.`
    if (!form.acceptTerms) f.acceptTerms = 'Please agree to the Terms and Privacy policy.'
    return f
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    const f = validate()
    setFields(f)
    if (Object.keys(f).length) return
    setBusy(true)
    try {
      await signUp({ ...form, name: form.name.trim(), email: form.email.trim() })
      navigate('/scan', { replace: true })
    } catch (err) {
      setFields(err.fields || {})
      if (!err.fields) setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      back="/"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link-accent t">
            Sign in
          </Link>
        </>
      }
    >
      <div className="auth-hero row">
        <Gobi pose="joy" size={64} label="Gobi the cabbage" />
        <h1 className="h-display">
          Create account. <span className="sub">Save scans and compare products later.</span>
        </h1>
      </div>

      <form className="auth-form" onSubmit={submit} noValidate>
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <div className="field">
          <label className="field-label" htmlFor="reg-name">
            Name
          </label>
          <input
            id="reg-name"
            className="fld t"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            aria-invalid={fields.name ? 'true' : undefined}
            aria-describedby={fields.name ? 'name-err' : undefined}
          />
          <FieldError id="name-err" text={fields.name} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="reg-email">
            Email
          </label>
          <input
            id="reg-email"
            className="fld t"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => set('email')(e.target.value)}
            aria-invalid={fields.email ? 'true' : undefined}
            aria-describedby={fields.email ? 'email-err' : undefined}
          />
          <FieldError id="email-err" text={fields.email} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="reg-password">
            Password
          </label>
          <PasswordInput
            id="reg-password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            invalid={Boolean(fields.password)}
            describedBy={fields.password ? 'pw-err pw-hint' : 'pw-hint'}
          />
          <span className="strength" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={n <= strength ? 'on' : ''} />
            ))}
          </span>
          <FieldError id="pw-err" text={fields.password} />
          <span id="pw-hint" className="field-hint">
            At least {MIN} characters. A number makes it stronger.
          </span>
        </div>
        <div className="field">
          <label className="check">
            <input type="checkbox" checked={form.acceptTerms} onChange={(e) => set('acceptTerms')(e.target.checked)} aria-describedby={fields.acceptTerms ? 'terms-err' : undefined} />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="ul t text">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="ul t text">
                Privacy policy
              </Link>
            </span>
          </label>
          <FieldError id="terms-err" text={fields.acceptTerms} />
        </div>
        <button type="submit" className="bp t wide" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}
