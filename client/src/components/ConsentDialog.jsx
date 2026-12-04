import { useEffect, useRef } from 'react'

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
    <div className="dialog-backdrop">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-body">
        <h2 id="consent-title">Send this photo for a better read?</h2>
        <div id="consent-body">
          <p>
            We couldn&apos;t read your <strong>{kindLabel}</strong> photo clearly. To try again, this photo will be sent to
            Google&apos;s Gemini service through our server. We don&apos;t store it.
          </p>
          {freeTier && (
            <p className="muted">
              This app uses Gemini&apos;s free tier. Under Google&apos;s terms for that tier, Google may use what is sent to improve
              its products. Don&apos;t send it if the photo shows anything private.
            </p>
          )}
          <p className="muted">Gemini only copies the text. It doesn&apos;t decide the verdict, and you&apos;ll check its text before anything is analysed.</p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn ghost" onClick={onDecline}>
            No, I&apos;ll type it
          </button>
          <button type="button" className="btn primary" ref={sendRef} onClick={onAccept}>
            Send this photo
          </button>
        </div>
      </div>
    </div>
  )
}
