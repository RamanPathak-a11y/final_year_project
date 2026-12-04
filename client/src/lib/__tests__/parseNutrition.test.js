import { describe, it, expect } from 'vitest'
import { parseNutritionText, toEngineNutrition } from '../parseNutrition'

// The noodles nutrition table, as Tesseract reads it from the screenshot.
const NOODLES = `NUTRITIONAL INFORMATION (Approx.)
Per 100 g Per Serving (70 g) %RDA*
Energy (kcal) 384 269 13.4%
Protein (g) 8.4 5.9
Carbohydrate (g) 58.6 41.0
Total Sugars (g) 1.8 1.3
Added Sugars (g) 1.1 0.8 1.5%
Total Fat (g) 12.5 8.8 13.1%
Saturated Fat (g) 8.2 5.7 26.1%
Trans Fat (g) 0.1 0.07 3.5%
Sodium (mg) 1000 700 35%`

describe('parseNutritionText', () => {
  it('reads the noodles table (per 100 g column)', () => {
    const { values, basis } = parseNutritionText(NOODLES)
    expect(basis).toBe('per_100g')
    expect(values.energy_kcal).toBe(384)
    expect(values.sodium_mg).toBe(1000)
    expect(values.saturated_fat_g).toBe(8.2)
    expect(values.added_sugar_g).toBe(1.1)
    expect(values.trans_fat_g).toBe(0.1)
    expect(values.total_fat_g).toBe(12.5)
    expect(values.total_sugar_g).toBe(1.8)
    expect(values.protein_g).toBe(8.4)
    expect(values.carbohydrate_g).toBe(58.6)
  })

  it('takes the per 100 g column when it is printed second', () => {
    const t = 'Per serving (30 g) Per 100 g\nSodium (mg) 270 900\nSaturated Fat (g) 1.5 5'
    const { values } = parseNutritionText(t)
    expect(values.sodium_mg).toBe(900)
    expect(values.saturated_fat_g).toBe(5)
  })

  it('handles messy OCR: O for 0, l for 1, decimal commas, kcal case', () => {
    const t = 'per 100g\nEnergy 384 Kcal\nSodium 1OOO mg\nSaturated fat 8,2 g\nTrans fat O.l g\nTotal fat l2.5g'
    const { values } = parseNutritionText(t)
    expect(values.energy_kcal).toBe(384)
    expect(values.sodium_mg).toBe(1000)
    expect(values.saturated_fat_g).toBe(8.2)
    expect(values.trans_fat_g).toBe(0.1)
    expect(values.total_fat_g).toBe(12.5)
  })

  it('reads "1,000" as a thousands separator', () => {
    expect(parseNutritionText('Per 100 g\nSodium (mg) 1,000').values.sodium_mg).toBe(1000)
  })

  it('prefers kcal when kJ and kcal share a line', () => {
    expect(parseNutritionText('Per 100 g\nEnergy 1607 kJ / 384 kcal').values.energy_kcal).toBe(384)
  })

  it('converts kJ-only energy and warns', () => {
    const r = parseNutritionText('Per 100 g\nEnergy (kJ) 1607')
    expect(r.values.energy_kcal).toBe(384)
    expect(r.warnings.join(' ')).toMatch(/kJ/)
  })

  it('converts salt to sodium with a warning', () => {
    const r = parseNutritionText('Per 100 g\nSalt (g) 2.5')
    expect(r.values.salt_g).toBe(2.5)
    expect(r.values.sodium_mg).toBe(983)
    expect(r.warnings.join(' ')).toMatch(/converted/)
  })

  it('keeps printed sodium when salt is also printed', () => {
    const r = parseNutritionText('Per 100 g\nSodium (mg) 1000\nSalt (g) 2.5')
    expect(r.values.sodium_mg).toBe(1000)
  })

  it('converts sodium printed in grams', () => {
    expect(parseNutritionText('Per 100 g\nSodium 0.9 g').values.sodium_mg).toBe(900)
  })

  it('flags per-serving-only labels', () => {
    const r = parseNutritionText('Per serving (25 g)\nSodium (mg) 200\nTotal fat (g) 7')
    expect(r.basis).toBe('per_serving')
    expect(r.servingSize).toBe('25 g')
    expect(r.warnings.join(' ')).toMatch(/per-serving/)
  })

  it('uses per 100 ml for drinks', () => {
    expect(parseNutritionText('Per 100 ml\nTotal Sugars (g) 10.6').basis).toBe('per_100ml')
  })

  it('never guesses missing values', () => {
    const r = parseNutritionText('Per 100 g\nProtein (g) 8')
    expect(r.values.sodium_mg).toBeNull()
    expect(r.values.added_sugar_g).toBeNull()
    expect(r.values.energy_kcal).toBeNull()
  })

  it('does not treat total sugar as added sugar', () => {
    const r = parseNutritionText('Per 100 g\nTotal Sugars (g) 20')
    expect(r.values.added_sugar_g).toBeNull()
    expect(r.warnings.join(' ')).toMatch(/Added sugar is not declared/)
  })

  it('ignores MUFA/PUFA, fibre and cholesterol rows', () => {
    const t = 'Per 100 g\nTotal Fat (g) 30\nSaturated Fat (g) 10\nMUFA (g) 12\nPUFA (g) 8\nDietary Fibre (g) 3\nCholesterol (mg) 0'
    const { values } = parseNutritionText(t)
    expect(values.total_fat_g).toBe(30)
    expect(values.saturated_fat_g).toBe(10)
  })

  it('warns when there is no basis heading', () => {
    const r = parseNutritionText('Sodium (mg) 400')
    expect(r.basis).toBe('unknown')
    expect(r.values.sodium_mg).toBe(400)
    expect(r.warnings.length).toBeGreaterThan(0)
  })

  it('warns when saturated fat exceeds total fat', () => {
    const r = parseNutritionText('Per 100 g\nTotal Fat (g) 5\nSaturated Fat (g) 8')
    expect(r.warnings.join(' ')).toMatch(/misread/)
  })

  it('handles empty input', () => {
    const r = parseNutritionText('')
    expect(r.values.sodium_mg).toBeNull()
    expect(r.warnings.length).toBe(1)
  })
})

describe('toEngineNutrition', () => {
  it('keeps only engine keys and drops nulls', () => {
    const { values } = parseNutritionText(NOODLES)
    expect(toEngineNutrition(values)).toEqual({
      energy_kcal: 384,
      sodium_mg: 1000,
      saturated_fat_g: 8.2,
      added_sugar_g: 1.1,
      trans_fat_g: 0.1,
      total_fat_g: 12.5,
    })
  })
})
