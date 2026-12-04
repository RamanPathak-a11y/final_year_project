import { COLOR_ICON, COLOR_WORD, TIER_LABEL, pretty } from '../lib/labels.js'

export default function IngredientsSection({ result }) {
  const { ingredients, processing } = result
  const unclassified = ingredients.items.filter((i) => !i.matched && i.status !== 'identified_off')

  return (
    <section className="card section" aria-labelledby="ingredients-title">
      <h2 id="ingredients-title">
        <span className={`dot dot-${result.layers.ingredients}`} aria-hidden="true">
          {COLOR_ICON[result.layers.ingredients]}
        </span>{' '}
        Ingredients: {COLOR_WORD[result.layers.ingredients]}
      </h2>

      <div className={`processing-badge processing-${processing.count >= 5 ? 'high' : processing.count > 0 ? 'mid' : 'low'}`}>
        <strong>{processing.level}</strong> <span className="small">({processing.count} processing marker{processing.count === 1 ? '' : 's'})</span>
        {processing.markers.length > 0 && <div className="small muted">{processing.markers.map(pretty).join(', ')}</div>}
        <div className="small muted">The processing badge is shown separately and does not set the colour by itself.</div>
      </div>

      <p className="small muted">In label order. The first three ingredients are in bold because they make up most of the product.</p>
      <ol className="ingredient-list">
        {ingredients.items.map((i, n) => (
          <li key={`${i.text}-${n}`} className={`${i.top3 ? 'top3' : ''} ${i.sub ? 'sub' : ''}`}>
            <span className="ing-name">{i.text}</span>
            {i.matched && i.tier && (
              <span className={`tier-badge tier-${i.tier}`}>
                {i.layerColor && <span aria-hidden="true">{COLOR_ICON[i.layerColor]} </span>}
                {TIER_LABEL[i.tier] || pretty(i.tier)}
              </span>
            )}
            {i.status === 'identified_off' && (
              <span className="off-tag" title={i.offId || ''}>
                identified via Open Food Facts{i.offName ? `: ${i.offName}` : ''}
              </span>
            )}
            {!i.matched && i.status !== 'identified_off' && <span className="tier-badge tier-none">Not in the dataset</span>}
            {i.rationale && <div className="small muted">{i.rationale}</div>}
          </li>
        ))}
      </ol>

      {unclassified.length > 0 && (
        <p className="small">
          <strong>Unclassified ({unclassified.length}):</strong> {unclassified.map((i) => i.text).join(', ')}. These are not in the ingredient
          dataset, so they were not judged either way.
        </p>
      )}
    </section>
  )
}
