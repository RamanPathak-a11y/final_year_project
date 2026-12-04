import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import { buildNutritionRows } from '../nutritionRows'

const require = createRequire(import.meta.url)
const { buildNutritionReference } = require('../../../../server/routes/meta.js')
const { loadData, buildIndex, classify } = require('../../../../server/classifier/classify.js')
const labels = require('../../../../server/classifier/labels.js')
const thresholds = require('../../../../server/classifier/datasets/nutrient_thresholds.json')

// The same objects /api/meta and /api/analyze return.
const meta = { thresholdsVerified: false, nutritionReference: buildNutritionReference(thresholds) }
const A = labels.find((c) => c.id === 'A').input
const data = loadData()
const result = JSON.parse(JSON.stringify(classify(A, data, buildIndex(data))))

const rows = buildNutritionRows({ meta, category: A.category, values: A.nutrition, servingSize: null, result })
const row = (k) => rows.find((r) => r.key === k)

describe('nutrition rows for test A', () => {
  it('sodium: 1000 mg, High above 900 mg (provisional), 50% of the 2,000 mg daily reference', () => {
    const r = row('sodium_mg')
    expect(r.valueText).toBe('1000 mg')
    expect(r.high.text).toBe('High above 900 mg per 100 g')
    expect(r.high.provisional).toBe(true)
    expect(r.share).toBe(50)
    expect(r.dailyRef).toBe(thresholds._meta.fssai_rda_reference_confirmed.sodium_mg)
    expect(r.verdict).toBe('High')
  })

  it('saturated fat: 8.2 g, High above 6 g, 37% of 22 g', () => {
    const r = row('saturated_fat_g')
    expect(r.valueText).toBe('8.2 g')
    expect(r.high.text).toBe('High above 6 g per 100 g')
    expect(r.share).toBe(37)
    expect(r.dailyRef).toBe(thresholds._meta.fssai_rda_reference_confirmed.saturated_fat_g)
  })

  it('every reference number traces to the dataset', () => {
    const rda = thresholds._meta.fssai_rda_reference_confirmed
    for (const r of rows) expect(r.dailyRef).toBe(rda[r.key])
    expect(row('added_sugar_g').high.value).toBe(thresholds.categories.instant_noodles_pasta.added_sugar_high_g_per_100g)
    expect(row('trans_fat_g').high.value).toBe(thresholds.categories.default.trans_fat_hard_flag_percent_of_total_fat)
  })

  it('energy and total fat are information only, with no cut-off', () => {
    expect(row('energy_kcal').informationOnly).toBe(true)
    expect(row('energy_kcal').high).toBeNull()
    expect(row('total_fat_g').high).toBeNull()
  })

  it('added sugar shows the ICMR-NIN 2024 guidance alongside the FSSAI reference', () => {
    const r = row('added_sugar_g')
    expect(r.guideline.topic).toBe('added sugar')
    expect(r.dailyRef).toBe(thresholds._meta.fssai_rda_reference_confirmed.added_sugar_g)
  })

  it('missing values say "not declared" and have no share', () => {
    const r = buildNutritionRows({ meta, category: 'default', values: {}, servingSize: null, result: null }).find((x) => x.key === 'sodium_mg')
    expect(r.valueText).toBe('not declared')
    expect(r.share).toBeNull()
    expect(r.dailyRefText).not.toBeNull()
  })

  it('per serving values appear when a serving size is given', () => {
    const r = buildNutritionRows({ meta, category: A.category, values: A.nutrition, servingSize: 70, result }).find((x) => x.key === 'sodium_mg')
    expect(r.perServingText).toBe('700 mg per serving')
    expect(r.shareServing).toBe(35)
  })

  it('beverages use per 100 ml cut-offs', () => {
    const r = buildNutritionRows({ meta, category: 'beverages', values: { sodium_mg: 10 }, servingSize: null, result: null }).find((x) => x.key === 'sodium_mg')
    expect(r.high.basis).toBe('per 100 ml')
  })
})
