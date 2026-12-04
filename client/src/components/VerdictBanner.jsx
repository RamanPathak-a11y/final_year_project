import { COLOR_ICON, COLOR_RANK, COLOR_WORD } from '../lib/labels.js'

// Colour + word + icon, so meaning never depends on colour alone. Reasons are the engine's own text.
export default function VerdictBanner({ result }) {
  const color = result.overall
  const reasons = [...result.reasons].sort((a, b) => COLOR_RANK[a.color] - COLOR_RANK[b.color])
  return (
    <section className={`verdict verdict-${color}`} aria-labelledby="verdict-title">
      <div className="verdict-head">
        <span className="verdict-icon" aria-hidden="true">
          {COLOR_ICON[color]}
        </span>
        <h2 id="verdict-title">
          <span className="visually-hidden">Overall verdict: </span>
          {COLOR_WORD[color]}
        </h2>
      </div>
      <ul className="layer-pills" aria-label="Verdict per section">
        {['nutrition', 'additives', 'ingredients'].map((layer) => (
          <li key={layer} className={`pill pill-${result.layers[layer]}`}>
            <span aria-hidden="true">{COLOR_ICON[result.layers[layer]]}</span> {layer[0].toUpperCase() + layer.slice(1)}: {COLOR_WORD[result.layers[layer]]}
          </li>
        ))}
      </ul>
      {reasons.length > 0 ? (
        <ul className="verdict-reasons">
          {reasons.map((r, i) => (
            <li key={i} className={`reason-${r.color}`}>
              <span aria-hidden="true">{COLOR_ICON[r.color]}</span> <span className="visually-hidden">{COLOR_WORD[r.color]}: </span>
              {r.text}
            </li>
          ))}
        </ul>
      ) : (
        <p>No concerns were found in the data for this label.</p>
      )}
    </section>
  )
}
