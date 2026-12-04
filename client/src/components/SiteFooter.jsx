import { Link } from 'react-router-dom'

export default function SiteFooter({ dataVersion, wide = false }) {
  return (
    <footer className={`site-footer ${wide ? 'wide' : ''}`}>
      <p>
        Informational only. Based on FSSAI regulations as captured in the dataset{dataVersion ? ` (version ${dataVersion})` : ''}. Not medical or legal
        advice. Contains information from Open Food Facts, available under the Open Database Licence.
      </p>
      <nav aria-label="Legal" className="legal-nav">
        <Link to="/privacy" className="ul t">
          Privacy
        </Link>
        <Link to="/terms" className="ul t">
          Terms
        </Link>
      </nav>
    </footer>
  )
}
