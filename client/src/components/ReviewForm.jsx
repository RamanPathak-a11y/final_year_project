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

function SourceTag({ card }) {
  if (!card.source) return null
  const text = `${SOURCE_LABEL[card.source]}${card.edited && card.source !== 'typed' ? ', edited' : ''}`
  if (card.source === 'gemini') {
    return (
      <span className="status xsmall c-yellow">
        <span className="dot sm" aria-hidden="true" />
        {text}
      </span>
    )
  }
  return <span className="xsmall faint">{text}</span>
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
  const canAnalyze = review.ingredientsText.trim() || Object.values(review.values).some((v) => v !== null)

  return (
    <form
      className="review"
      onSubmit={(e) => {
        e.preventDefault()
        onAnalyze()
      }}
    >
      <h1 className="h-display">
        Check before analysing. <span className="sub">Fix anything misread. Empty boxes mean not declared.</span>
      </h1>

      <label className="field">
        <span className="field-label quiet">Product type</span>
        <select className="fld t" value={review.category} onChange={(e) => set({ category: e.target.value })}>
          {meta.categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
      </label>

      <section className="review-sec">
        <div className="sec-head">
          <h2 className="h-section">Ingredients</h2>
          <SourceTag card={cards.ingredients} />
        </div>
        <textarea
          className="fld t"
          aria-label="Ingredient list"
          rows={6}
          value={review.ingredientsText}
          onChange={(e) => set({ ingredientsText: e.target.value })}
          placeholder="Refined Wheat Flour (Maida), Palm Oil, Salt"
        />
      </section>

      <section className="review-sec">
        <div className="sec-head">
          <h2 className="h-section">Nutrition</h2>
          <SourceTag card={cards.nutrition} />
        </div>
        {cards.nutrition.source === 'gemini' && <p className="small muted">AI read text can contain mistakes. Please check it against your pack.</p>}
        <label className="inline-field small muted">
          Values are
          <select className="fld t fld-sm" value={review.basis} onChange={(e) => set({ basis: e.target.value })}>
            {BASIS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {review.basis === 'per_serving' && (
          <p className="alert alert-warn">The cut-offs are per 100 g / 100 ml. If your pack prints a per 100 g column, use that instead.</p>
        )}
        <div className="num-rows">
          {FIELDS.map((f) => (
            <label key={f.key} className="num-row">
              <span className="num-label">
                {f.label} <span className="faint">({f.unit})</span>
              </span>
              <input
                className="fld t num-input mono"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={review.values[f.key] ?? ''}
                placeholder="—"
                onChange={(e) => setValue(f.key, e.target.value)}
              />
            </label>
          ))}
          <label className="num-row">
            <span className="num-label">
              Serving size <span className="faint">(g)</span>
            </span>
            <input
              className="fld t num-input mono"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={review.servingSize ?? ''}
              placeholder="optional"
              onChange={(e) => set({ servingSize: e.target.value === '' ? null : Number(e.target.value) })}
            />
          </label>
        </div>
        {review.salt_g !== null && review.salt_g !== undefined && <p className="xsmall faint">The label printed salt ({review.salt_g} g); sodium above was worked out from it.</p>}
        {review.warnings.length > 0 && (
          <ul className="alert alert-warn warn-list">
            {review.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </section>

      {meta.componentOptions && meta.componentOptions.length > 0 && (
        <details className="more">
          <summary>
            Made of other foods? <span className="faint">Optional</span>
          </summary>
          <p className="small muted">For composite products such as pizza: tick the FSSAI categories of the components, so additives carried in by them are checked against the right rows.</p>
          {meta.componentOptions.map((g) => (
            <div key={g.group} className="component-group">
              <span className="xsmall faint">{g.group}</span>
              <div className="chips">
                {g.codes.map(({ code, name }) => (
                  <label key={code} className="chip t">
                    <input type="checkbox" checked={review.componentCategories.includes(code)} onChange={() => toggleComponent(code)} />
                    <span>
                      <span className="mono">{code}</span>
                      {name ? ` ${name}` : ''}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </details>
      )}

      <div className="btn-row">
        <button type="button" className="bs t" onClick={onBack}>
          Back
        </button>
        <button type="submit" className="bp t grow" disabled={busy || !canAnalyze}>
          {busy ? 'Analysing…' : 'Analyze'}
        </button>
      </div>
    </form>
  )
}
