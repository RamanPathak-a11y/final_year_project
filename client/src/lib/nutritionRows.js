// Builds the display rows for the nutrition section. Every reference number comes from /api/meta
// (which reads nutrient_thresholds.json); the verdict comes from the engine. Nothing here sets a colour.

const ENGINE_ROW_NAME = {
  added_sugar_g: 'Added sugar',
  saturated_fat_g: 'Saturated fat',
  sodium_mg: 'Sodium',
  trans_fat_g: 'Trans fat',
}

const fmt = (n) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  if (Math.abs(n) >= 100) return String(Math.round(n))
  return String(Math.round(n * 10) / 10)
}

export function sharePercent(value, reference) {
  if (!Number.isFinite(value) || !Number.isFinite(reference) || reference <= 0) return null
  return Math.round((value / reference) * 100)
}

export function buildNutritionRows({ meta, category, values, servingSize, result }) {
  const ref = meta.nutritionReference
  const cat = ref.categories[category] || ref.categories.default
  const daily = ref.dailyReference.values
  const icmr = ref.icmrNin2024.statements
  const engineRows = (result && result.nutrition && result.nutrition.rows) || []
  const serving = Number.isFinite(servingSize) && servingSize > 0 ? servingSize : null

  return ref.nutrients.map((n) => {
    const value = values && Number.isFinite(values[n.key]) ? values[n.key] : null
    const dailyRef = Number.isFinite(daily[n.key]) ? daily[n.key] : null
    const perServing = value !== null && serving ? (value * serving) / 100 : null

    let high = null
    if (n.highKey && cat[n.highKey]) {
      const c = cat[n.highKey]
      high = { text: `High above ${fmt(c.value)} ${n.unit} ${c.basis}`, value: c.value, basis: c.basis, provisional: cat.verify_needed || !meta.thresholdsVerified }
    } else if (n.transFlag && Number.isFinite(cat.trans_fat_percent_of_total_fat)) {
      high = { text: `Flag above ${fmt(cat.trans_fat_percent_of_total_fat)}% of total fat`, value: cat.trans_fat_percent_of_total_fat, basis: 'of total fat', provisional: cat.verify_needed || !meta.thresholdsVerified }
    }

    const engineRow = engineRows.find((r) => r.nutrient === ENGINE_ROW_NAME[n.key]) || null
    const guideline = n.icmrTopic ? icmr.find((s) => s.topic === n.icmrTopic) || null : null

    return {
      key: n.key,
      label: n.label,
      unit: n.unit,
      value,
      valueText: value === null ? 'not declared' : `${fmt(value)} ${n.unit}`,
      perServingText: perServing === null ? null : `${fmt(perServing)} ${n.unit} per serving`,
      informationOnly: Boolean(n.informationOnly),
      high,
      verdict: engineRow ? engineRow.verdict : null,
      engineValueText: engineRow ? engineRow.value : null,
      dailyRef,
      dailyRefText: dailyRef === null ? null : `${fmt(dailyRef)} ${n.unit}`,
      share: value === null ? null : sharePercent(value, dailyRef),
      shareServing: perServing === null ? null : sharePercent(perServing, dailyRef),
      guideline,
    }
  })
}
