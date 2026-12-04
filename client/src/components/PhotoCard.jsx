import { useId } from 'react'
import { SOURCE_LABEL } from '../lib/labels.js'

// One independent photo flow: capture, preview, OCR, confidence, "Try a better read", typed fallback.
// A failure here never blocks the other card.
export default function PhotoCard({ kind, title, hint, placeholder, card, geminiEnabled, onPhoto, onTextChange, onBetterRead, onClear }) {
  const id = useId()
  const reading = card.status === 'reading' || card.status === 'gemini'
  const low = card.confidence && card.confidence.level === 'low'

  return (
    <section className="card photo-card" aria-labelledby={`${id}-title`}>
      <div className="card-head">
        <h2 id={`${id}-title`}>{title}</h2>
        {card.source && (
          <span className={`source-tag source-${card.source}`}>
            {SOURCE_LABEL[card.source]}
            {card.edited && card.source !== 'typed' ? ', edited' : ''}
          </span>
        )}
      </div>
      <p className="muted small">{hint}</p>

      <div className="photo-row">
        <label className="btn secondary file-btn" htmlFor={`${id}-file`}>
          {card.previewUrl ? 'Retake photo' : 'Take or choose photo'}
        </label>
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
        {card.previewUrl && (
          <button type="button" className="btn ghost small" onClick={onClear} disabled={reading}>
            Remove photo
          </button>
        )}
      </div>

      {card.previewUrl && <img className="preview" src={card.previewUrl} alt={`Your ${title.toLowerCase()} photo`} />}

      {reading && (
        <div className="progress" role="status" aria-live="polite">
          <div className="progress-bar" style={{ width: `${Math.round((card.progress || 0) * 100)}%` }} />
          <span>{card.status === 'gemini' ? 'Sending to Gemini for a better read…' : `Reading text… ${Math.round((card.progress || 0) * 100)}%`}</span>
        </div>
      )}

      {card.confidence && !reading && (
        <div className={`confidence-badge ${low ? 'low' : 'ok'}`} role="status">
          <span aria-hidden="true">{low ? '!' : '✓'}</span>
          <span>
            {low ? 'Low confidence read' : 'Read looks clear'}
            {Number.isFinite(card.confidence.score) && card.confidence.score > 0 ? ` (score ${card.confidence.score})` : ''}
          </span>
        </div>
      )}
      {low && !reading && card.confidence.reasons.length > 0 && (
        <ul className="small muted reasons">
          {card.confidence.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      {card.error && (
        <p className="error small" role="alert">
          {card.error}
        </p>
      )}
      {card.source === 'gemini' && (
        <p className="note small">Read by Gemini. AI-read text can contain mistakes, so please check it against your pack.</p>
      )}

      {card.uploadBlob && geminiEnabled && !reading && (
        <button type="button" className={`btn ${low ? 'primary' : 'ghost'} small`} onClick={onBetterRead}>
          Try a better read
        </button>
      )}

      <label className="field" htmlFor={`${id}-text`}>
        <span>{card.previewUrl ? 'Text from the photo (check and correct it)' : 'Or type / paste the text'}</span>
        <textarea
          id={`${id}-text`}
          rows={kind === 'nutrition' ? 8 : 6}
          value={card.text}
          placeholder={placeholder}
          disabled={reading}
          onChange={(e) => onTextChange(e.target.value)}
        />
      </label>
    </section>
  )
}
