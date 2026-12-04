import { describe, it, expect } from 'vitest'
import { geminiNutritionToText, geminiIngredientsToText } from '../geminiText'
import { parseNutritionText } from '../parseNutrition'

describe('Gemini reads go through the same parsers as Tesseract text', () => {
  it('nutrition values round-trip through parseNutritionText', () => {
    const data = {
      basis: 'per_100g',
      servingSize: '70 g',
      values: { energy_kcal: 384, total_fat_g: 12.5, saturated_fat_g: 8.2, trans_fat_g: 0.1, carbohydrate_g: null, total_sugar_g: 1.8, added_sugar_g: 1.1, protein_g: 8.4, sodium_mg: 1000, salt_g: null },
    }
    const { values, basis } = parseNutritionText(geminiNutritionToText(data))
    expect(basis).toBe('per_100g')
    expect(values).toMatchObject({ energy_kcal: 384, total_fat_g: 12.5, saturated_fat_g: 8.2, trans_fat_g: 0.1, added_sugar_g: 1.1, sodium_mg: 1000 })
    expect(values.carbohydrate_g).toBeNull()
  })

  it('per-serving reads keep their basis and serving size', () => {
    const r = parseNutritionText(geminiNutritionToText({ basis: 'per_serving', servingSize: '25 g', values: { sodium_mg: 200 } }))
    expect(r.basis).toBe('per_serving')
    expect(r.servingSize).toBe('25 g')
  })

  it('salt-only reads convert to sodium with a warning', () => {
    const r = parseNutritionText(geminiNutritionToText({ basis: 'per_100g', servingSize: null, values: { salt_g: 2.5, sodium_mg: null } }))
    expect(r.values.sodium_mg).toBe(983)
    expect(r.warnings.join(' ')).toMatch(/converted/)
  })

  it('ingredient text is normalised like OCR text, keeping [unclear]', () => {
    expect(geminiIngredientsToText({ ingredientsText: 'Ingredients: Salt ,  [unclear], Sugar.' })).toBe('Salt, [unclear], Sugar')
  })
})
