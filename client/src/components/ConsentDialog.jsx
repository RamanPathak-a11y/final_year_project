import { useEffect, useRef } from 'react'
import Gobi from './Gobi.jsx'

// Asks before ONE photo leaves the browser. Nothing is sent unless the user presses "Send this photo".
export default function ConsentDialog({ open, kindLabel, freeTier, onAccept, onDecline }) {
  const sendRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    sendRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onDecline()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onDecline])

  if (!open) return null
  return (
    <div className="sheet-backdrop">
      <div className="sheet-wrap">
        <Gobi pose="surprised" size={88} className="sheet-gobi" />
        <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-body">
          <span className="sheet-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="#F5C451" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" fill="none" stroke="#F5C451" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <h2 id="consent-title" className="h-section">
            Send this photo for a better read?
          </h2>
          <div id="consent-body" className="sheet-body">
            <p className="sheet-lead">
              We couldn&apos;t read your <strong>{kindLabel}</strong> photo clearly. To try again, this photo will be sent to Google&apos;s Gemini service
              through our server. We don&apos;t store it.
            </p>
            {freeTier && (
              <p className="sheet-note small muted">
                This app uses Gemini&apos;s free tier. Under Google&apos;s terms for that tier, Google may use what is sent to improve its products.
              </p>
            )}
            <p className="small muted">Gemini only copies the text. It doesn&apos;t decide the verdict, and you check its text before anything is analysed.</p>
          </div>
          <div className="sheet-actions">
            <button type="button" className="bp t" ref={sendRef} onClick={onAccept}>
              Send this photo
            </button>
            <button type="button" className="bs t sheet-secondary" onClick={onDecline}>
              No, I&apos;ll type it
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
