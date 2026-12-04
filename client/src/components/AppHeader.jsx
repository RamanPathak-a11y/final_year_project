import { Link } from 'react-router-dom'
import AppIcon from './AppIcon.jsx'
import { useAuth } from '../lib/auth.jsx'

const STEPS = ['Photos', 'Check', 'Result']

// Header for the app screens: brand, account link, and (on the scan flow) the three-step progress bar.
export default function AppHeader({ step = null }) {
  const { user } = useAuth()
  return (
    <div className="app-head">
      <header className="app-bar">
        <Link to="/" className="brand-link">
          <AppIcon size={32} />
          <span className="brand-name">Food Label Scanner</span>
        </Link>
        <nav aria-label="Account" className="app-bar-nav">
          {step !== null && <span className="step-count">Step {step + 1} of 3</span>}
          {user ? (
            <Link to="/history" className="ul t small">
              Your scans
            </Link>
          ) : (
            <Link to="/login" className="ul t small">
              Sign in
            </Link>
          )}
        </nav>
      </header>
      {step !== null && (
        <ol className="steps" aria-label="Steps">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined} className={i <= step ? 'on' : ''}>
              <span className="step-bar" aria-hidden="true" />
              <span className="step-label">{label}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
