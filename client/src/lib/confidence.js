// Confidence scoring for one OCR read. Pure functions, so they can be unit-tested without Tesseract.
// Returns { score, level: 'ok' | 'low', reasons[] }.
import { INGREDIENTS, NUTRITION, SCORE_DECIMALS } from '../config/ocrThresholds.js'
import { parseNutritionText } from './parseNutrition.js'

const round = (n) => {
  const f = 10 ** SCORE_DECIMALS
  return Math.round(n * f) / f
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

// A token "looks like noise" if it has no letters/digits, or is a run of look-alike strokes such as "lI1|".
function isNoise(tok) {
  if (!/[a-z0-9]/i.test(tok)) return true
  if (/^[lI1|!/\\]{2,}$/.test(tok)) return true
  if (tok.length >= 4 && !/[aeiou0-9]/i.test(tok)) return true
  return false
}

export function scoreIngredients(text, words = []) {
  const t = INGREDIENTS
  const reasons = []
  const confs = words.map((w) => w.confidence).filter((c) => typeof c === 'number')
  const meanConf = mean(confs)
  if (confs.length && meanConf < t.minMeanConfidence) reasons.push(`Average word confidence is ${round(meanConf)} (below ${t.minMeanConfidence}).`)
  const weak = confs.filter((c) => c < t.lowWordConfidence).length
  if (confs.length && weak / confs.length > t.maxWeakWordShare) reasons.push(`${weak} of ${confs.length} words were hard to read.`)
  const clean = (text || '').trim()
  if (clean.length < t.minChars) reasons.push('Very little text was found.')
  const seps = (clean.match(/[,;]/g) || []).length
  if (seps < t.minSeparators) reasons.push('No list separators (commas) were found.')
  const tokens = clean.split(/\s+/).filter(Boolean)
  const noise = tokens.filter(isNoise).length
  if (tokens.length && noise / tokens.length > t.maxNoiseShare) reasons.push('Much of the text looks like noise.')
  return { score: round(meanConf), level: reasons.length ? 'low' : 'ok', reasons }
}

export function scoreNutrition(text, words = []) {
  const t = NUTRITION
  const reasons = []
  const confs = words.map((w) => w.confidence).filter((c) => typeof c === 'number')
  const meanConf = mean(confs)
  if (confs.length && meanConf < t.minMeanConfidence) reasons.push(`Average word confidence is ${round(meanConf)} (below ${t.minMeanConfidence}).`)
  const { values } = parseNutritionText(text || '')
  const key = [
    values.sodium_mg !== null,
    values.saturated_fat_g !== null,
    values.added_sugar_g !== null || values.total_sugar_g !== null,
    values.energy_kcal !== null,
  ].filter(Boolean).length
  if (key < t.minKeyNutrients) reasons.push(`Only ${key} of the 4 key nutrients (sodium, saturated fat, sugar, energy) were found.`)
  return { score: round(meanConf), level: reasons.length ? 'low' : 'ok', reasons }
}

export function scoreRead(kind, text, words) {
  return kind === 'nutrition' ? scoreNutrition(text, words) : scoreIngredients(text, words)
}
