import { useId } from 'react'
import { SOURCE_LABEL } from '../lib/labels.js'

// One independent photo flow: capture, preview, OCR, confidence, "Try a better read", typed fallback.
// A failure here never blocks the other card.
export default function PhotoCard({ kind, number, title, hint, placeholder, card, geminiEnabled, onPhoto, onTextChange, onBetterRead, onClear }) {
  const id = useId()
  const reading = card.status === 'reading' || card.status === 'gemini'
  const low = card.confidence && card.confidence.level === 'low'
  const sourceText = card.source ? `${SOURCE_LABEL[card.source]}${card.edited && card.source !== 'typed' ? ', edited' : ''}` : null

  return (
    <section className="photo-card" aria-labelledby={`${id}-title`}>
      <div className="sec-head">
        <div className="sec-title">
          <span className="sec-num mono" aria-hidden="true">
            {number}
          </span>
          <h2 id={`${id}-title`} className="h-section">
            {title}
          </h2>
        </div>
        {sourceText && <span className={`xsmall ${card.source === 'gemini' ? 'c-yellow' : 'faint'}`}>{sourceText}</span>}
      </div>
      <p className="small muted">{hint}</p>

      <input
        id={`${id}-file`}
        className="visually-hidden"
        type="file"
        accept="image/*"
        capture="environment"
        disabled={reading}
        onChange={(e) => {
          const f = e.target.files && e.target.files[0]
          if (f) onPhoto(f)
          e.target.value = ''
        }}
      />

      {!card.previewUrl ? (
        <label className="drop t" htmlFor={`${id}-file`}>
          <span className="drop-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24">
              <path d="M9 4.5 7.6 6.5H5A2.5 2.5 0 0 0 2.5 9v8.5A2.5 2.5 0 0 0 5 20h14a2.5 2.5 0 0 0 2.5-2.5V9A2.5 2.5 0 0 0 19 6.5h-2.6L15 4.5H9Z" fill="none" stroke="#0B1A0C" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="3.6" fill="none" stroke="#0B1A0C" strokeWidth="1.8" />
            </svg>
          </span>
          <span className="drop-text">
            <span className="drop-title">Take or choose a photo</span>
            <span className="small faint">JPEG, PNG or WebP</span>
          </span>
        </label>
      ) : (
        <div className="photo-row">
          <img className="thumb" src={card.previewUrl} alt={`Your ${title.toLowerCase()} photo`} />
          <div className="photo-meta">
            {reading ? (
              <div className="progress" role="status" aria-live="polite">
                <span className="small muted">{card.status === 'gemini' ? 'Sending to Gemini for a better read…' : `Reading text… ${Math.round((card.progress || 0) * 100)}%`}</span>
                <span className="progress-track" aria-hidden="true">
                  <span className="progress-fill" style={{ width: `${Math.round((card.progress || 0) * 100)}%` }} />
                </span>
              </div>
            ) : (
              card.confidence && (
                <span className={`status ${low ? 'c-yellow' : 'c-green'}`} role="status">
                  <span className="dot" aria-hidden="true" />
                  {low ? 'Low confidence read' : 'Read looks clear'}
                  {Number.isFinite(card.confidence.score) && card.confidence.score > 0 ? ` · score ${card.confidence.score}` : ''}
                </span>
              )
            )}
            <div className="photo-actions">
              {card.uploadBlob && geminiEnabled && !reading && (
                <button type="button" className="text-btn ul t" onClick={onBetterRead}>
                  Try a better read
                </button>
              )}
              <label htmlFor={`${id}-file`} className="text-btn ul t" style={{ cursor: 'pointer' }}>
                Retake
              </label>
              <button type="button" className="text-btn ul t" onClick={onClear} disabled={reading}>
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {low && !reading && card.confidence.reasons.length > 0 && (
        <ul className="reasons xsmall faint">
          {card.confidence.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {card.error && (
        <p className="alert alert-error" role="alert">
          {card.error}
        </p>
      )}
      {card.source === 'gemini' && <p className="small muted">Read by Gemini. AI-read text can contain mistakes, so please check it against your pack.</p>}

      <label className="field" htmlFor={`${id}-text`}>
        <span className="field-label quiet">{card.previewUrl ? 'Text from the photo, check and correct it' : 'Or type the text'}</span>
        <textarea
          id={`${id}-text`}
          className="fld t"
          rows={card.text ? (kind === 'nutrition' ? 8 : 6) : 3}
          value={card.text}
          placeholder={placeholder}
          disabled={reading}
          onChange={(e) => onTextChange(e.target.value)}
        />
      </label>
    </section>
  )
}
