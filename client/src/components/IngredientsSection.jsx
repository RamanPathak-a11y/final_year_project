import { COLOR_WORD, TIER_LABEL, pretty } from '../lib/labels.js'

const TIER_CLASS = { high: 'c-red', moderate: 'c-yellow', low: 'c-green', uncertain_opaque: 'c-yellow' }

export default function IngredientsSection({ result }) {
  const { ingredients, processing } = result
  const unclassified = ingredients.items.filter((i) => !i.matched && i.status !== 'identified_off')
  const color = result.layers.ingredients

  return (
    <section className="res-sec" aria-labelledby="ingredients-title">
      <div className="sec-head">
        <h2 id="ingredients-title" className="h-section">
          Ingredients
        </h2>
        <span className={`status c-${color}`}>
          <span className="dot sm" aria-hidden="true" />
          {COLOR_WORD[color]}
        </span>
      </div>

      <p>
        <strong className="w600">{processing.level}</strong>{' '}
        <span className="muted">
          · {processing.count} processing marker{processing.count === 1 ? '' : 's'}
        </span>
      </p>
      {processing.markers.length > 0 && <p className="xsmall faint">{processing.markers.map(pretty).join(', ')}. The processing badge does not set the colour by itself.</p>}
      <p className="xsmall faint">In label order. The first three are in bold because they make up most of the product.</p>

      <ol className="line-list ing-list">
        {ingredients.items.map((i, n) => (
          <li key={`${i.text}-${n}`} className={`ing-row ${i.sub ? 'sub' : ''}`}>
            <span className="ing-num mono xsmall faint" aria-hidden="true">
              {n + 1}
            </span>
            <span className="ing-main">
              <span className={i.top3 ? 'ing-name top3' : 'ing-name'}>{i.text}</span>
              {i.status === 'identified_off' && (
                <span className="xsmall faint" title={i.offId || ''}>
                  {' '}
                  identified via Open Food Facts{i.offName ? `: ${i.offName}` : ''}
                  {i.offCategory ? ` (${i.offCategory})` : ''}
                  {i.processingMarker ? ` · counts as ${pretty(i.processingMarker).toLowerCase()}` : ''}
                </span>
              )}
              {i.rationale && <span className="ing-why xsmall faint">{i.rationale}</span>}
            </span>
            {i.matched && i.tier ? (
              <span className={`xsmall ${TIER_CLASS[i.tier] || 'c-muted'}`}>{TIER_LABEL[i.tier] || pretty(i.tier)}</span>
            ) : i.status !== 'identified_off' ? (
              <span className="xsmall faint">Not in the dataset</span>
            ) : null}
          </li>
        ))}
      </ol>

      {unclassified.length > 0 && (
        <p className="small muted">
          <strong className="w600">Unclassified ({unclassified.length}):</strong> {unclassified.map((i) => i.text).join(', ')}. These are not in the
          ingredient dataset, so they were not judged either way.
        </p>
      )}
    </section>
  )
}
