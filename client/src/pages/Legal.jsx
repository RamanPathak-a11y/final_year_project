import AppHeader from '../components/AppHeader.jsx'
import SiteFooter from '../components/SiteFooter.jsx'

function LegalPage({ title, sub, children }) {
  return (
    <div className="app">
      <AppHeader />
      <main id="main" className="app-main legal">
        <h1 className="h-display">
          {title} <span className="sub">{sub}</span>
        </h1>
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}

export function Privacy() {
  return (
    <LegalPage title="Privacy." sub="What this app keeps, and what it never does.">
      <section>
        <h2 className="h-section">Photos</h2>
        <p className="muted">
          Photos are read on your phone with Tesseract and are not uploaded. If a photo can&apos;t be read, the app asks first. Only if you press
          &quot;Send this photo&quot; is that one photo sent through our server to Google&apos;s Gemini service to copy its text. Our server keeps it in
          memory for that request only and never stores or logs it.
        </p>
        <p className="muted">
          When the app uses Gemini&apos;s free tier, Google&apos;s terms for that tier allow Google to use what is sent to improve its products. The
          consent prompt says so before anything is sent.
        </p>
      </section>
      <section>
        <h2 className="h-section">Accounts</h2>
        <p className="muted">
          If you create an account we store your name, your email and a scrambled (hashed) form of your password. We cannot see your password. A
          cookie keeps you signed in for up to 7 days; it is used for nothing else.
        </p>
      </section>
      <section>
        <h2 className="h-section">Saved scans</h2>
        <p className="muted">
          When you are signed in, each analysis is saved to your history: the product type, the ingredient text, the nutrition numbers and the verdict.
          Photos are never saved. You can delete any scan from &quot;Your scans&quot;. Without an account nothing is saved.
        </p>
      </section>
      <section>
        <h2 className="h-section">No tracking</h2>
        <p className="muted">There are no adverts, no analytics and no third-party trackers. Fonts and reading tools are served from this site.</p>
      </section>
    </LegalPage>
  )
}

export function Terms() {
  return (
    <LegalPage title="Terms." sub="A student project, offered for information only.">
      <section>
        <h2 className="h-section">What the verdict is</h2>
        <p className="muted">
          The Green, Yellow or Red verdict is worked out from FSSAI regulations as captured in this project&apos;s datasets. The datasets are not the full
          regulation, some cut-offs are provisional, and text read from photos can be wrong. The verdict is informational only and is not medical,
          nutritional or legal advice.
        </p>
      </section>
      <section>
        <h2 className="h-section">Your part</h2>
        <p className="muted">
          Check the text the app read against your pack before you rely on it. Don&apos;t upload photos of anything other than food labels, and
          don&apos;t try to break or overload the service.
        </p>
      </section>
      <section>
        <h2 className="h-section">Availability</h2>
        <p className="muted">
          This is a final-year BTech project. It may be slow to wake up, change, or go offline without notice, and accounts may be reset during
          development.
        </p>
      </section>
      <section>
        <h2 className="h-section">Open Food Facts</h2>
        <p className="muted">Contains information from Open Food Facts, available under the Open Database Licence.</p>
      </section>
    </LegalPage>
  )
}
