import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthShell from '../components/AuthShell.jsx'
import Gobi from '../components/Gobi.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useAuth } from '../lib/auth.jsx'

// Only same-site paths are allowed as a redirect target.
const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : '/scan')

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    try {
      await signIn(email, password)
      navigate(safeNext(params.get('next')), { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      back="/"
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="link-accent t">
            Create an account
          </Link>
        </>
      }
    >
      <div className="auth-hero">
        <Gobi pose="wave" size={72} label="Gobi the cabbage" />
        <h1 className="h-display">
          Welcome back. <span className="sub">Sign in to keep your scan history.</span>
        </h1>
      </div>

      <form className="auth-form" onSubmit={submit} noValidate>
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <label className="field">
          <span className="field-label">Email</span>
          <input className="fld t" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <div className="field">
          <label className="field-label" htmlFor="login-password">
            Password
          </label>
          <PasswordInput id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <button type="submit" className="bp t wide" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <Link to="/scan" className="ul t small center-link">
        Scan without an account
      </Link>
    </AuthShell>
  )
}
