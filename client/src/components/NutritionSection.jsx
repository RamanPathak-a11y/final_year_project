import { buildNutritionRows } from '../lib/nutritionRows.js'
import { COLOR_ICON, COLOR_WORD } from '../lib/labels.js'

// Plain-language notes shown when a row is opened. Words only: every number is read from the data.
const ABOUT = {
  energy_kcal: 'Energy is how many calories the food gives. It is shown for information only and never changes the colour, so nutritious but energy-dense foods such as nuts are not penalised.',
  total_fat_g: 'All fat in the food. The engine has no total-fat cut-off; it is used to work out the trans-fat share.',
  saturated_fat_g: 'Saturated fat is common in palm oil, ghee and butter. Eating a lot of it is linked to heart disease.',
  trans_fat_g: 'Trans fat mostly comes from partially hydrogenated oils. It is flagged on its own because it is especially harmful.',
  added_sugar_g: 'Sugar added during making, not sugar naturally in milk or fruit.',
  sodium_mg: 'Sodium mostly comes from salt. A label may print salt instead of sodium; the app converts it and says so.',
}

const VERDICT_CLASS = { High: 'red', Moderate: 'yellow', Low: 'green' }

export default function NutritionSection({ meta, category, values, servingSize, salt_g, result }) {
  const rows = buildNutritionRows({ meta, category, values, servingSize, result })
  const ref = meta.nutritionReference
  const nut = result.nutrition
  return (
    <section className="card section" aria-labelledby="nutrition-title">
      <h2 id="nutrition-title">
        <span className={`dot dot-${nut.color}`} aria-hidden="true">
          {COLOR_ICON[nut.color]}
        </span>{' '}
        Nutrition: {COLOR_WORD[nut.color]}
      </h2>
      <p className="small">
        Two or more &quot;High&quot; results among added sugar, saturated fat and sodium make this section red; one makes it yellow. Trans fat
        above its limit is red on its own. Energy never changes the colour.
      </p>
      <p className="small muted legend-line">
        Limits are regulator reference values for an average adult, not personal medical advice. &quot;High&quot; cut-offs are provisional until
        FSSAI finalises its rule.
      </p>

      <ul className="nutrient-rows">
        {rows.map((r) => (
          <li key={r.key} className="nutrient-row">
            <details>
              <summary>
                <div className="nr-top">
                  <span className="nr-name">{r.label}</span>
                  <span className="nr-value">{r.valueText}</span>
                  {r.verdict ? (
                    <span className={`verdict-chip chip-${VERDICT_CLASS[r.verdict] || 'grey'}`}>{r.verdict}</span>
                  ) : r.informationOnly ? (
                    <span className="verdict-chip chip-grey">Information only</span>
                  ) : null}
                </div>
                <div className={`nr-bar ${r.value === null ? 'greyed' : ''}`} aria-hidden="true">
                  <div className="nr-fill" style={{ width: `${Math.min(100, r.share || 0)}%` }} />
                </div>
                <div className="nr-meta small">
                  {r.high && (
                    <span>
                      {r.high.text}
                      {r.high.provisional && <em className="provisional"> (provisional)</em>}
                    </span>
                  )}
                  {r.dailyRefText && (
                    <span className={r.value === null ? 'muted' : ''}>
                      {r.share !== null ? `${r.share}% of ` : ''}
                      {r.dailyRefText} {r.informationOnly ? 'daily reference' : 'daily limit (FSSAI reference)'}
                    </span>
                  )}
                  {r.perServingText && (
                    <span>
                      {r.perServingText}
                      {r.shareServing !== null ? ` (${r.shareServing}% of daily reference)` : ''}
                    </span>
                  )}
                  {r.key === 'sodium_mg' && salt_g !== null && salt_g !== undefined && Number.isFinite(ref.dailyReference.values.salt_g) && (
                    <span>
                      Salt on label: {salt_g} g (daily reference {ref.dailyReference.values.salt_g} g salt)
                    </span>
                  )}
                </div>
                {r.key === 'added_sugar_g' && r.guideline && (
                  <div className="nr-meta small">
                    <span>FSSAI daily reference: {r.dailyRefText}</span>
                    <span>ICMR-NIN 2024 guidance: {r.guideline.value}</span>
                  </div>
                )}
              </summary>
              <div className="nr-about small">
                <p>{ABOUT[r.key]}</p>
                {r.engineValueText && <p>Engine reading: {r.engineValueText}.</p>}
                {r.guideline && r.key !== 'added_sugar_g' && <p>ICMR-NIN 2024: {r.guideline.value}</p>}
                <p className="muted">
                  Daily reference source: {ref.dailyReference.source || 'FSSAI labelling regulation'}.
                  {r.high ? ` "High" cut-off: ${r.high.provisional ? 'provisional, reconstructed from the draft FSSAI HFSS proposal' : 'verified'}.` : ''}
                </p>
              </div>
            </details>
          </li>
        ))}
      </ul>

      {nut.notes && nut.notes.length > 0 && (
        <ul className="small muted">
          {nut.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
