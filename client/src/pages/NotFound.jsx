import { Link } from 'react-router-dom'
import AppHeader from '../components/AppHeader.jsx'
import Gobi from '../components/Gobi.jsx'

export default function NotFound() {
  return (
    <div className="app">
      <AppHeader />
      <main id="main" className="app-main empty">
        <Gobi pose="surprised" size={104} />
        <h1 className="h-display">
          Page not found. <span className="sub">Gobi looked everywhere.</span>
        </h1>
        <div className="btn-row">
          <Link to="/scan" className="bp t grow">
            Scan a label
          </Link>
          <Link to="/" className="bs t">
            Home
          </Link>
        </div>
      </main>
    </div>
  )
}
