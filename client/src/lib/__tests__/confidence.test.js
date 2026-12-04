import { describe, it, expect } from 'vitest'
import { scoreIngredients, scoreNutrition } from '../confidence'
import { INGREDIENTS, NUTRITION } from '../../config/ocrThresholds'

const words = (text, conf) => text.split(/\s+/).map((t) => ({ text: t, confidence: conf }))

const GOOD_ING = 'Refined Wheat Flour (Maida), Palm Oil, Iodized Salt, Wheat Gluten, Thickeners (508 & 412)'
const GOOD_NUT = 'Per 100 g\nEnergy (kcal) 384\nAdded Sugars (g) 1.1\nSaturated Fat (g) 8.2\nSodium (mg) 1000'

describe('scoreIngredients', () => {
  it('a clear list is ok', () => {
    const r = scoreIngredients(GOOD_ING, words(GOOD_ING, 92))
    expect(r.level).toBe('ok')
    expect(r.score).toBe(92)
    expect(r.reasons).toEqual([])
  })

  it('low mean confidence is low', () => {
    const r = scoreIngredients(GOOD_ING, words(GOOD_ING, INGREDIENTS.minMeanConfidence - 10))
    expect(r.level).toBe('low')
    expect(r.reasons.join(' ')).toMatch(/Average word confidence/)
  })

  it('many weak words is low even if the mean is fine', () => {
    const w = words(GOOD_ING, 99)
    for (let i = 0; i < w.length * 0.5; i++) w[i].confidence = INGREDIENTS.lowWordConfidence - 20
    const r = scoreIngredients(GOOD_ING, w)
    expect(r.reasons.join(' ')).toMatch(/hard to read/)
  })

  it('short text and missing separators are low', () => {
    const r = scoreIngredients('Salt', words('Salt', 95))
    expect(r.level).toBe('low')
    expect(r.reasons.length).toBeGreaterThanOrEqual(2)
  })

  it('noise is low', () => {
    const noisy = '~~ |||| lIl1 ^^ ,, xkcdq ~~, ;; ## ||| %%%% Salt'
    const r = scoreIngredients(noisy, words(noisy, 90))
    expect(r.reasons.join(' ')).toMatch(/noise/)
  })
})

describe('scoreNutrition', () => {
  it('all key nutrients with good confidence is ok', () => {
    expect(scoreNutrition(GOOD_NUT, words(GOOD_NUT, 90)).level).toBe('ok')
  })

  it('too few key nutrients is low', () => {
    const t = 'Per 100 g\nProtein (g) 8\nSodium (mg) 400'
    const r = scoreNutrition(t, words(t, 95))
    expect(r.level).toBe('low')
    expect(r.reasons.join(' ')).toMatch(`Only 1 of the 4`)
    expect(NUTRITION.minKeyNutrients).toBeGreaterThan(1)
  })

  it('low confidence is low', () => {
    expect(scoreNutrition(GOOD_NUT, words(GOOD_NUT, NUTRITION.minMeanConfidence - 5)).level).toBe('low')
  })
})
