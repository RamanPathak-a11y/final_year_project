import { Link } from 'react-router-dom'
import AppIcon from '../components/AppIcon.jsx'
import Gobi from '../components/Gobi.jsx'
import SiteFooter from '../components/SiteFooter.jsx'
import { useAuth } from '../lib/auth.jsx'

// Example panel in the hero: the noodles label used throughout the project (test A).
const SAMPLE = [
  ['Energy', '384 kcal'],
  ['Total fat', '12.5 g'],
  ['Saturated fat', '8.2 g', true],
  ['Trans fat', '0.1 g'],
  ['Added sugar', '1.1 g'],
  ['Sodium', '1000 mg', true],
]

const STEPS = [
  ['Photograph the label', 'The nutrition table and the ingredient list, read on your phone.'],
  ['Check what was read', 'Compare with your pack and fix anything misread before anything is analysed.'],
  ['Read the verdict', 'Nutrition, additives and ingredients each get a colour, with the rule behind it.'],
]

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function Landing() {
  const { user } = useAuth()
  return (
    <div className="landing">
      <div className="landing-inner">
        <header className="land-head">
          <Link to="/" className="brand-link">
            <AppIcon size={36} />
            <span className="brand-name lg">Food Label Scanner</span>
          </Link>
          <nav aria-label="Main" className="land-nav">
            <a href="#how" className="ul t small">
              How it works
            </a>
            {user ? (
              <Link to="/history" className="ul t small">
                Your scans
              </Link>
            ) : (
              <Link to="/login" className="ul t small">
                Sign in
              </Link>
            )}
            <Link to={user ? '/scan' : '/register'} className="bp t btn-sm">
              {user ? 'Scan a label' : 'Get started'}
            </Link>
          </nav>
        </header>

        <main id="main">
          <section className="hero">
            <div className="hero-copy">
              <h1 className="hero-h">
                The food label checker for Indian packs. <span className="sub">Snap it, read the verdict.</span>
              </h1>
              <p className="hero-lead">
                Photograph the nutrition table and ingredient list. Every nutrient, additive and ingredient is checked against FSSAI regulations, with the
                reason shown.
              </p>
              <div className="hero-ctas">
                <Link to="/scan" className="bp t">
                  Scan a label
                  <Arrow />
                </Link>
                {!user && (
                  <Link to="/login" className="bs t">
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <div className="hero-art" aria-label="Example: an instant noodles label gets a Red verdict" role="img">
              <div className="hero-art-inner">
                <div className="label-card" aria-hidden="true">
                  <p className="label-title">Nutrition information</p>
                  <p className="label-sub">Per 100 g · serving size 70 g</p>
                  <div className="label-rows">
                    {SAMPLE.map(([k, v, hot]) => (
                      <div key={k} className={hot ? 'label-row hot' : 'label-row'}>
                        <span>{k}</span>
                        <span className="mono">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="label-verdict" aria-hidden="true">
                  <span className="label-verdict-word">Red</span>
                  <span className="xsmall muted">2 nutrients of concern</span>
                </div>
                <Gobi pose="hero" size={168} className="hero-gobi" />
              </div>
            </div>
          </section>

          <section id="how" className="land-sec">
            <h2 className="land-h2">
              How the verdict is made. <span className="sub">You stay in control of the text.</span>
            </h2>
            <ol className="how-list">
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <span className="how-num">{i + 1}</span>
                  <div>
                    <h3 className="h-section">{title}</h3>
                    <p className="muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="land-sec bordered">
            <h2 className="land-h2">Your photos stay on your phone.</h2>
            <div className="privacy-grid">
              <div>
                <h3 className="land-h3">Read on device</h3>
                <p className="muted">Text is read with Tesseract on your phone. Nothing is uploaded for a normal scan.</p>
              </div>
              <div>
                <h3 className="land-h3">Gemini only if you say yes</h3>
                <p className="muted">If a photo can&apos;t be read, we ask before sending it to Gemini. It only copies the text and never decides the verdict.</p>
              </div>
            </div>
          </section>

          <section className="land-cta">
            <div className="land-cta-left">
              <Gobi pose="joy" size={96} />
              <h2 className="h-display">Scan your next pack with Gobi.</h2>
            </div>
            <Link to={user ? '/scan' : '/register'} className="bp t">
              {user ? 'Scan a label' : 'Create a free account'}
            </Link>
          </section>
        </main>

        <SiteFooter wide />
      </div>
    </div>
  )
}
