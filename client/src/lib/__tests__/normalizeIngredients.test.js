import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import { normalizeIngredients } from '../normalizeIngredients'

const require = createRequire(import.meta.url)
const { parseLabel } = require('../../../../server/classifier/classify.js')
const labels = require('../../../../server/classifier/labels.js')
const A = labels.find((c) => c.id === 'A').input.ingredientsText

// What parseLabel sees, without the cosmetic "cleaned" string.
const parsed = (t) => {
  const p = parseLabel(t)
  return { items: p.items, topLevelCount: p.topLevelCount }
}

// The noodles ingredient list as it appears in a bulleted screenshot.
const BULLETED_NOODLES = `INGREDIENTS:
Noodles:
• Refined Wheat Flour (Maida)
• Palm Oil
• Iodized Salt
• Wheat Gluten
• Thickeners (508 & 412)
• Acidity Regulators (501(i),
  500(i))
• Humectant (451(i))
Masala Tastemaker:
• Mixed Spices (Onion, Coriander, Red Chilli,
  Turmeric, Garlic, Cumin, Ginger & more)
• Hydrolysed Groundnut Protein
• Refined Wheat Flour (Maida)
• Sugar & Starch
• Iodized Salt
• Flavour Enhancers & Acidity Regulators
• Permitted Colour (150d)`

describe('normalizeIngredients', () => {
  it('bulleted noodles screenshot parses exactly like test A', () => {
    expect(parsed(normalizeIngredients(BULLETED_NOODLES))).toEqual(parsed(A))
  })

  it('keeps section prefixes', () => {
    const out = normalizeIngredients(BULLETED_NOODLES)
    expect(out).toContain('Noodles: Refined Wheat Flour')
    expect(out).toContain('Masala Tastemaker: Mixed Spices')
  })

  it('leaves an already clean string unchanged in meaning', () => {
    expect(parsed(normalizeIngredients(A))).toEqual(parsed(A))
  })

  it('strips the header in its common OCR forms', () => {
    expect(normalizeIngredients('Ingredients: Salt, Sugar')).toBe('Salt, Sugar')
    expect(normalizeIngredients('lngredients - Salt, Sugar')).toBe('Salt, Sugar')
    expect(normalizeIngredients('INGREDIENT LIST: Salt')).toBe('Salt')
  })

  it('joins one-item-per-line lists with commas', () => {
    expect(normalizeIngredients('Almonds\nSalt\nSunflower Oil')).toBe('Almonds, Salt, Sunflower Oil')
  })

  it('joins wrapped paragraph text with spaces, not commas', () => {
    const raw = 'Carbonated Water, Sugar, Acidity\nRegulator (338), Caffeine'
    expect(normalizeIngredients(raw)).toBe('Carbonated Water, Sugar, Acidity Regulator (338), Caffeine')
  })

  it('never inserts a comma inside parentheses', () => {
    const raw = 'Mixed Spices (Onion\nGarlic\nGinger)\nSalt'
    expect(normalizeIngredients(raw)).toBe('Mixed Spices (Onion Garlic Ginger), Salt')
  })

  it('does not split when the next line starts with a bracket', () => {
    expect(normalizeIngredients('Refined Wheat Flour\n(Maida)\nSalt')).toBe('Refined Wheat Flour (Maida), Salt')
  })

  it('fixes OCR letter/digit slips inside INS codes', () => {
    expect(normalizeIngredients('Humectant (45l(i)), Thickener (5O8)')).toBe('Humectant (451(i)), Thickener (508)')
    expect(normalizeIngredients('Acidity Regulator (501(l))')).toBe('Acidity Regulator (501(i))')
    expect(normalizeIngredients('Colour (lNS 102)')).toBe('Colour (INS 102)')
  })

  it('does not touch ordinary words that contain O, l or S', () => {
    expect(normalizeIngredients('Soya Oil, Lentils, Salt')).toBe('Soya Oil, Lentils, Salt')
  })

  it('closes an unbalanced bracket left by a cropped photo', () => {
    expect(normalizeIngredients('Salt, Spices (Chilli, Cumin')).toBe('Salt, Spices (Chilli, Cumin)')
  })

  it('collapses whitespace and stray separators', () => {
    expect(normalizeIngredients('  Salt ,,  Sugar ;  ,Oil .  ')).toBe('Salt, Sugar; Oil')
  })

  it('joins hyphenated line breaks', () => {
    expect(normalizeIngredients('Hydro-\nlysed Groundnut Protein, Salt')).toBe('Hydrolysed Groundnut Protein, Salt')
  })

  it('handles numbered lists and dashes as bullets', () => {
    expect(normalizeIngredients('1. Sugar\n2. Cocoa Butter\n- Milk Solids')).toBe('Sugar, Cocoa Butter, Milk Solids')
  })

  it('returns an empty string for empty or non-string input', () => {
    expect(normalizeIngredients('')).toBe('')
    expect(normalizeIngredients(null)).toBe('')
    expect(normalizeIngredients('   \n  ')).toBe('')
  })
})
