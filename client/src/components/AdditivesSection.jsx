import { ADDITIVE_STATUS, COLOR_ICON, COLOR_WORD, STATUS_LEGEND, pretty } from '../lib/labels.js'

function groupName(item) {
  if (item.className) return pretty(item.className)
  if (Array.isArray(item.classes) && item.classes.length) return item.classes[0]
  return 'Other'
}

export default function AdditivesSection({ result }) {
  const { additives } = result
  const groups = new Map()
  for (const item of additives.items) {
    const g = groupName(item)
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(item)
  }

  return (
    <section className="card section" aria-labelledby="additives-title">
      <h2 id="additives-title">
        <span className={`dot dot-${result.layers.additives}`} aria-hidden="true">
          {COLOR_ICON[result.layers.additives]}
        </span>{' '}
        Additives: {COLOR_WORD[result.layers.additives]}
      </h2>
      {additives.items.length === 0 && <p className="muted">No additives were found in the ingredient list.</p>}

      {[...groups.entries()].map(([group, items]) => (
        <div key={group} className="additive-group">
          <h3>{group}</h3>
          <ul className="additive-list">
            {items.map((e, i) => (
              <li key={`${e.code || e.label}-${i}`} className="additive">
                <div className="add-top">
                  <span className="ins">{e.code ? `INS ${e.code}` : 'No INS'}</span>
                  <span className="add-name">{e.name || e.label}</span>
                  <span className={`status-badge status-${e.layerColor}`}>
                    <span aria-hidden="true">{COLOR_ICON[e.layerColor]}</span> {ADDITIVE_STATUS[e.status] || pretty(e.status)}
                  </span>
                </div>
                <div className="small muted">
                  <code>{e.status}</code>
                  {e.limits && e.limits.length > 0 && <span> · Limit: {e.limits.join('; ')}</span>}
                </div>
                {e.detail && <p className="small">{e.detail}</p>}
                {e.condition && <p className="small">Condition: {e.condition}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <details className="legend">
        <summary>What do the yellow statuses mean?</summary>
        <dl className="small">
          {STATUS_LEGEND.map(([code, text]) => (
            <div key={code}>
              <dt>
                <code>{code}</code> ({ADDITIVE_STATUS[code]})
              </dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className="small muted">Labels don&apos;t print additive quantities, so limits are shown for information but not compared.</p>
      </details>
    </section>
  )
}
