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
  const color = result.layers.additives

  return (
    <section className="res-sec" aria-labelledby="additives-title">
      <div className="sec-head">
        <h2 id="additives-title" className="h-section">
          Additives
        </h2>
        <span className={`status c-${color}`}>
          <span className="dot sm" aria-hidden="true" />
          {COLOR_WORD[color]}
        </span>
      </div>
      {additives.items.length === 0 && <p className="small muted">No additives were found in the ingredient list.</p>}

      {[...groups.entries()].map(([group, items]) => (
        <div key={group} className="add-group">
          <h3 className="add-group-name small muted">{group}</h3>
          <ul className="line-list">
            {items.map((e, i) => (
              <li key={`${e.code || e.label}-${i}`} className="add-row">
                <span className="add-top">
                  <span className="add-ins mono xsmall faint">{e.code ? `INS ${e.code}` : 'No INS'}</span>
                  <span className="add-name small">{e.name || e.label}</span>
                  <span className={`add-status xsmall c-${e.layerColor}`}>
                    <span aria-hidden="true">{COLOR_ICON[e.layerColor]}</span> {ADDITIVE_STATUS[e.status] || pretty(e.status)}
                  </span>
                </span>
                <span className="xsmall faint">
                  <code>{e.status}</code>
                  {e.limits && e.limits.length > 0 && <span> · Limit: {e.limits.join('; ')}</span>}
                </span>
                {e.codeVia === 'open_food_facts' && <span className="xsmall faint">Printed without a number; the INS code was found via Open Food Facts.</span>}
                {e.detail && <span className="xsmall faint">{e.detail}</span>}
                {e.condition && <span className="xsmall faint">Condition: {e.condition}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <details className="more">
        <summary>What do the yellow statuses mean?</summary>
        <dl className="legend small">
          {STATUS_LEGEND.map(([code, text]) => (
            <div key={code}>
              <dt>
                <code>{code}</code> ({ADDITIVE_STATUS[code]})
              </dt>
              <dd className="muted">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="xsmall faint">Labels don&apos;t print additive quantities, so limits are shown for information but not compared.</p>
      </details>
    </section>
  )
}
