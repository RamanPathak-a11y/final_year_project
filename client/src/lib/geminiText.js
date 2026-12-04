// Turns a validated Gemini read back into plain text, so it goes through the SAME parsers as Tesseract text
// and lands in the card's text box for the user to check.
import { normalizeIngredients } from './normalizeIngredients.js'

const ROWS = [
  ['energy_kcal', 'Energy (kcal)'],
  ['protein_g', 'Protein (g)'],
  ['carbohydrate_g', 'Carbohydrate (g)'],
  ['total_sugar_g', 'Total Sugars (g)'],
  ['added_sugar_g', 'Added Sugars (g)'],
  ['total_fat_g', 'Total Fat (g)'],
  ['saturated_fat_g', 'Saturated Fat (g)'],
  ['trans_fat_g', 'Trans Fat (g)'],
  ['sodium_mg', 'Sodium (mg)'],
  ['salt_g', 'Salt (g)'],
]

const HEADING = {
  per_100g: 'Per 100 g',
  per_100ml: 'Per 100 ml',
  per_serving: 'Per serving',
  unknown: '',
}

export function geminiNutritionToText(data) {
  const lines = []
  let heading = HEADING[data.basis] ?? ''
  if (data.basis === 'per_serving' && data.servingSize) heading += ` (${data.servingSize})`
  if (heading) lines.push(heading)
  for (const [key, label] of ROWS) {
    const v = data.values ? data.values[key] : null
    if (typeof v === 'number' && Number.isFinite(v)) lines.push(`${label} ${v}`)
  }
  return lines.join('\n')
}

export function geminiIngredientsToText(data) {
  return normalizeIngredients(data.ingredientsText || '')
}
