import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMeta } from '../lib/api.js'

const BackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// Frame for the sign-in and register screens: back link, content, and a notice when accounts are switched off.
export default function AuthShell({ back = '/', children, footer }) {
  const [accountsOff, setAccountsOff] = useState(false)
  useEffect(() => {
    getMeta()
      .then((m) => setAccountsOff(m.accounts && m.accounts.enabled === false))
      .catch(() => {})
  }, [])
  return (
    <div className="auth">
      <Link to={back} className="icon-btn t" aria-label="Back">
        <BackIcon />
      </Link>
      <main id="main" className="auth-main">
        {accountsOff && (
          <p className="alert alert-warn" role="status">
            Accounts are not available right now. You can still <Link to="/scan" className="ul t c-yellow">scan without an account</Link>.
          </p>
        )}
        {children}
      </main>
      {footer && <p className="auth-foot small muted">{footer}</p>}
    </div>
  )
}
