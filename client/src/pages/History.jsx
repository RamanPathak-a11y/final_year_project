import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AppHeader from '../components/AppHeader.jsx'
import SiteFooter from '../components/SiteFooter.jsx'
import Gobi from '../components/Gobi.jsx'
import { deleteScan, listScans } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { COLOR_ICON, COLOR_WORD, categoryLabel } from '../lib/labels.js'

const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}

const firstIngredients = (text) => (text || '').split(',').slice(0, 3).join(',').trim() || 'No ingredient list'

export default function History() {
  const { user, ready, signOut } = useAuth()
  const [scans, setScans] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!ready || !user) return
    listScans()
      .then((b) => setScans(b.scans))
      .catch((e) => setError(e.message))
  }, [ready, user])

  const remove = async (id) => {
    try {
      await deleteScan(id)
      setScans((s) => s.filter((x) => x.id !== id))
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="app">
      <AppHeader />
      <main id="main" className="app-main">
        {!ready ? (
          <div className="skeleton-list" aria-label="Loading">
            <span />
            <span />
            <span />
          </div>
        ) : !user ? (
          <div className="empty">
            <Gobi pose="wave" size={88} />
            <h1 className="h-display">
              Your scans. <span className="sub">Sign in to see the products you checked.</span>
            </h1>
            <div className="btn-row">
              <Link to="/login?next=/history" className="bp t grow">
                Sign in
              </Link>
              <Link to="/register" className="bs t">
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="intro">
              <h1 className="h-display">
                Your scans. <span className="sub">Saved text and verdicts, newest first. Photos are never saved.</span>
              </h1>
              <p className="small muted">
                Signed in as {user.email} ·{' '}
                <button type="button" className="text-btn ul t" onClick={signOut}>
                  Sign out
                </button>
              </p>
            </div>
            {error && (
              <p className="alert alert-error" role="alert">
                {error}
              </p>
            )}
            {scans === null && !error ? (
              <div className="skeleton-list" aria-label="Loading">
                <span />
                <span />
                <span />
              </div>
            ) : scans && scans.length === 0 ? (
              <div className="empty">
                <Gobi pose="read" size={88} />
                <p className="muted">No scans yet. Your first check will appear here.</p>
                <Link to="/scan" className="bp t">
                  Scan a label
                </Link>
              </div>
            ) : (
              <ul className="line-list history-list">
                {(scans || []).map((s) => (
                  <li key={s.id} className="hist-row">
                    <span className={`hist-verdict c-${s.overall}`}>
                      <span aria-hidden="true">{COLOR_ICON[s.overall]}</span> {COLOR_WORD[s.overall]}
                    </span>
                    <span className="hist-main">
                      <span className="hist-title">{categoryLabel(s.category)}</span>
                      <span className="xsmall faint">{firstIngredients(s.ingredientsText)}</span>
                      {s.reasons && s.reasons[0] && <span className="xsmall muted">{s.reasons[0].text}</span>}
                      <span className="xsmall faint mono">{fmtDate(s.createdAt)}</span>
                    </span>
                    <button type="button" className="text-btn ul t" onClick={() => remove(s.id)} aria-label={`Delete scan from ${fmtDate(s.createdAt)}`}>
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {scans && scans.length > 0 && (
              <Link to="/scan" className="bp t wide">
                Scan another product
              </Link>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
