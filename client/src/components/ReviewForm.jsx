import { SOURCE_LABEL, categoryLabel } from '../lib/labels.js'

const FIELDS = [
  { key: 'energy_kcal', label: 'Energy', unit: 'kcal' },
  { key: 'total_fat_g', label: 'Total fat', unit: 'g' },
  { key: 'saturated_fat_g', label: 'Saturated fat', unit: 'g' },
  { key: 'trans_fat_g', label: 'Trans fat', unit: 'g' },
  { key: 'added_sugar_g', label: 'Added sugar', unit: 'g' },
  { key: 'sodium_mg', label: 'Sodium', unit: 'mg' },
]

const BASIS = [
  ['per_100g', 'per 100 g'],
  ['per_100ml', 'per 100 ml'],
  ['per_serving', 'per serving only'],
  ['unknown', 'not sure'],
]

function sourceTag(card) {
  if (!card.source) return null
  return (
    <span className={`source-tag source-${card.source}`}>
      {SOURCE_LABEL[card.source]}
      {card.edited && card.source !== 'typed' ? ', edited' : ''}
    </span>
  )
}

// Step 2: nothing is analysed until the user has seen and, if needed, corrected these values.
export default function ReviewForm({ meta, review, cards, busy, onChange, onBack, onAnalyze }) {
  const set = (patch) => onChange({ ...review, ...patch })
  const setValue = (key, raw) => {
    const v = raw === '' ? null : Number(raw)
    set({ values: { ...review.values, [key]: Number.isFinite(v) ? v : null } })
  }
  const toggleComponent = (code) => {
    const has = review.componentCategories.includes(code)
    set({ componentCategories: has ? review.componentCategories.filter((c) => c !== code) : [...review.componentCategories, code] })
  }
  const unitBasis = review.basis === 'per_100ml' ? '100 ml' : '100 g'

  return (
    <form
      className="card review"
      onSubmit={(e) => {
        e.preventDefault()
        onAnalyze()
      }}
    >
      <h2>Check before analysing</h2>
      <p className="muted small">Compare these with your pack and fix anything that was misread. Empty boxes mean &quot;not declared&quot;.</p>

      <label className="field">
        <span>Product type</span>
        <select value={review.category} onChange={(e) => set({ category: e.target.value })}>
          {meta.categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="group">
        <legend>
          Ingredients {sourceTag(cards.ingredients)}
        </legend>
        <textarea
          aria-label="Ingredient list"
          rows={6}
          value={review.ingredientsText}
          onChange={(e) => set({ ingredientsText: e.target.value })}
          placeholder="Refined Wheat Flour (Maida), Palm Oil, Salt, …"
        />
      </fieldset>

      <fieldset className="group">
        <legend>
          Nutrition {sourceTag(cards.nutrition)}
        </legend>
        <label className="field inline">
          <span>Values are</span>
          <select value={review.basis} onChange={(e) => set({ basis: e.target.value })}>
            {BASIS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {review.basis === 'per_serving' && (
          <p className="warn small">The cut-offs are per 100 g / 100 ml. If your pack prints a per 100 g column, use that instead.</p>
        )}
        <div className="nutrient-grid">
          {FIELDS.map((f) => (
            <label key={f.key} className="field">
              <span>
                {f.label} <small className="muted">({f.unit} per {unitBasis})</small>
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={review.values[f.key] ?? ''}
                placeholder="not declared"
                onChange={(e) => setValue(f.key, e.target.value)}
              />
            </label>
          ))}
          <label className="field">
            <span>
              Serving size <small className="muted">(g or ml, optional)</small>
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={review.servingSize ?? ''}
              placeholder="e.g. 70"
              onChange={(e) => set({ servingSize: e.target.value === '' ? null : Number(e.target.value) })}
            />
          </label>
        </div>
        {review.salt_g !== null && review.salt_g !== undefined && (
          <p className="small muted">The label printed salt ({review.salt_g} g); sodium above was worked out from it.</p>
        )}
        {review.warnings.length > 0 && (
          <ul className="warn small">
            {review.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </fieldset>

      {meta.componentOptions && meta.componentOptions.length > 0 && (
        <details className="group">
          <summary>Made of other foods? (optional, for composite products such as pizza)</summary>
          <p className="small muted">Tick the FSSAI categories of the components, so additives carried in by them are checked against the right rows.</p>
          {meta.componentOptions.map((g) => (
            <div key={g.group} className="component-group">
              <strong className="small">{g.group}</strong>
              <div className="chips">
                {g.codes.map(({ code, name }) => (
                  <label key={code} className="chip">
                    <input type="checkbox" checked={review.componentCategories.includes(code)} onChange={() => toggleComponent(code)} />
                    <span>
                      {code}
                      {name ? ` ${name}` : ''}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </details>
      )}

      <div className="actions">
        <button type="button" className="btn ghost" onClick={onBack}>
          Back to photos
        </button>
        <button type="submit" className="btn primary" disabled={busy || (!review.ingredientsText.trim() && !Object.values(review.values).some((v) => v !== null))}>
          {busy ? 'Analysing…' : 'Analyze'}
        </button>
      </div>
    </form>
  )
}
