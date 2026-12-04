import { buildNutritionRows } from '../lib/nutritionRows.js'
import { COLOR_WORD } from '../lib/labels.js'

// Plain-language notes shown when a row is opened. Words only: every number is read from the data.
const ABOUT = {
  energy_kcal: 'Energy is how many calories the food gives. It is shown for information only and never changes the colour, so nutritious but energy-dense foods such as nuts are not penalised.',
  total_fat_g: 'All fat in the food. The engine has no total-fat cut-off; it is used to work out the trans-fat share.',
  saturated_fat_g: 'Saturated fat is common in palm oil, ghee and butter. Eating a lot of it is linked to heart disease.',
  trans_fat_g: 'Trans fat mostly comes from partially hydrogenated oils. It is flagged on its own because it is especially harmful.',
  added_sugar_g: 'Sugar added during making, not sugar naturally in milk or fruit.',
  sodium_mg: 'Sodium mostly comes from salt. A label may print salt instead of sodium; the app converts it and says so.',
}

const VERDICT_CLASS = { High: 'c-red', Moderate: 'c-yellow', Low: 'c-green' }
const BAR_CLASS = { High: 'bar-red', Moderate: 'bar-yellow', Low: 'bar-green' }

export default function NutritionSection({ meta, category, values, servingSize, salt_g, result }) {
  const rows = buildNutritionRows({ meta, category, values, servingSize, result })
  const ref = meta.nutritionReference
  const nut = result.nutrition
  return (
    <section className="res-sec" aria-labelledby="nutrition-title">
      <div className="sec-head">
        <h2 id="nutrition-title" className="h-section">
          Nutrition
        </h2>
        <span className={`status c-${nut.color}`}>
          <span className="dot sm" aria-hidden="true" />
          {COLOR_WORD[nut.color]}
        </span>
      </div>
      <p className="small muted">
        Two or more &quot;High&quot; results among added sugar, saturated fat and sodium make this section red; one makes it yellow. Trans fat above its
        limit is red on its own. Energy never changes the colour.
      </p>
      <p className="xsmall faint">
        Limits are regulator reference values for an average adult, not personal medical advice. &quot;High&quot; cut-offs are provisional until FSSAI
        finalises its rule.
      </p>

      <ul className="line-list">
        {rows.map((r) => (
          <li key={r.key} className="nrow">
            <details>
              <summary>
                <span className="nrow-top">
                  <span className="nrow-name">{r.label}</span>
                  <span className="mono">{r.valueText}</span>
                  <span className={`nrow-verdict small ${r.verdict ? VERDICT_CLASS[r.verdict] || 'c-muted' : 'c-muted'}`}>
                    {r.verdict || (r.informationOnly ? 'Info' : '')}
                  </span>
                </span>
                {r.dailyRefText && (
                  <span className={`bar ${r.value === null ? 'greyed' : ''}`} aria-hidden="true">
                    <span className={`bar-fill ${r.verdict ? BAR_CLASS[r.verdict] || '' : 'bar-muted'}`} style={{ width: `${Math.min(100, r.share || 0)}%` }} />
                  </span>
                )}
                <span className="nrow-meta xsmall faint">
                  {r.high && (
                    <span>
                      {r.high.text}
                      {r.high.provisional && <span className="c-yellow"> (provisional)</span>}
                    </span>
                  )}
                  {r.dailyRefText && (
                    <span>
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
                  {r.key === 'added_sugar_g' && r.guideline && (
                    <>
                      <span>FSSAI daily reference: {r.dailyRefText}</span>
                      <span>ICMR-NIN 2024 guidance: {r.guideline.value}</span>
                    </>
                  )}
                </span>
              </summary>
              <div className="nrow-about small muted">
                <p>{ABOUT[r.key]}</p>
                {r.engineValueText && <p>Engine reading: {r.engineValueText}.</p>}
                {r.guideline && r.key !== 'added_sugar_g' && <p>ICMR-NIN 2024: {r.guideline.value}</p>}
                <p className="faint">
                  Daily reference source: {ref.dailyReference.source || 'FSSAI labelling regulation'}.
                  {r.high ? ` "High" cut-off: ${r.high.provisional ? 'provisional, reconstructed from the draft FSSAI HFSS proposal' : 'verified'}.` : ''}
                </p>
              </div>
            </details>
          </li>
        ))}
      </ul>

      {nut.notes && nut.notes.length > 0 && (
        <ul className="notes xsmall faint">
          {nut.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
