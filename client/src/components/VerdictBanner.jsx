import Gobi from './Gobi.jsx'
import { COLOR_ICON, COLOR_RANK, COLOR_WORD, categoryLabel } from '../lib/labels.js'

const POSE = { red: 'worried', yellow: 'calm', green: 'joy' }

// Big verdict word + icon, per-layer summary and the engine's reasons (worst first). Meaning never relies on colour alone.
export default function VerdictBanner({ result, categoryLabel: category }) {
  const color = result.overall
  const reasons = [...result.reasons].sort((a, b) => COLOR_RANK[a.color] - COLOR_RANK[b.color])
  return (
    <section className={`verdict verdict-${color}`} aria-labelledby="verdict-title">
      <div className="verdict-top">
        <div className="verdict-word">
          <p className="small muted">Overall verdict{category ? ` · ${categoryLabel(category)}` : ''}</p>
          <h1 id="verdict-title" className={`verdict-h c-${color}`}>
            <span className="visually-hidden">Overall verdict: </span>
            {COLOR_WORD[color]}
          </h1>
        </div>
        <Gobi pose={POSE[color]} size={104} />
      </div>
      <ul className="layer-grid" aria-label="Verdict per section">
        {['nutrition', 'additives', 'ingredients'].map((layer) => (
          <li key={layer}>
            <span className="xsmall faint">{layer[0].toUpperCase() + layer.slice(1)}</span>
            <span className={`layer-val c-${result.layers[layer]}`}>
              <span aria-hidden="true">{COLOR_ICON[result.layers[layer]]}</span> {COLOR_WORD[result.layers[layer]]}
            </span>
          </li>
        ))}
      </ul>
      {reasons.length > 0 ? (
        <ul className="verdict-reasons">
          {reasons.map((r, i) => (
            <li key={i}>
              <span className={`reason-mark mono c-${r.color}`} aria-hidden="true">
                {COLOR_ICON[r.color]}
              </span>
              <span className="visually-hidden">{COLOR_WORD[r.color]}: </span>
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No concerns were found in the data for this label.</p>
      )}
    </section>
  )
}
