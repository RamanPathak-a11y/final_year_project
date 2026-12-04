// Reads a nutrition table (OCR text, Gemini text or typed text) into numbers the engine uses.
// Returns { values, basis, warnings }. A value that is not found is null ("not declared"); never guessed.

export const NUTRIENT_KEYS = [
  'energy_kcal',
  'total_fat_g',
  'saturated_fat_g',
  'trans_fat_g',
  'carbohydrate_g',
  'total_sugar_g',
  'added_sugar_g',
  'protein_g',
  'sodium_mg',
  'salt_g',
];

// Grams of salt -> milligrams of sodium (salt is about 39.3% sodium).
export const SODIUM_MG_PER_G_SALT = 393;
const KJ_PER_KCAL = 4.184;

// Order matters: more specific labels first.
const ROWS = [
  { key: 'saturated_fat_g', re: /\b(saturated\s*fat(ty\s*acids?)?|saturates|sat\.?\s*fat|sfa)\b/i },
  { key: 'trans_fat_g', re: /\b(trans\s*fat(ty\s*acids?)?|trans|tfa)\b/i },
  { key: 'mufa_pufa', re: /\b(mono|poly)\s*-?\s*unsaturated|\b(mufa|pufa)\b/i, ignore: true },
  { key: 'total_fat_g', re: /\b(total\s*fat|fat\s*total|fats?)\b/i },
  { key: 'added_sugar_g', re: /\badded\s*sugars?\b/i },
  { key: 'total_sugar_g', re: /\b(total\s*sugars?|of\s*which\s*sugars?|sugars?)\b/i },
  { key: 'fibre', re: /\b(dietary\s*)?fib(re|er)\b/i, ignore: true },
  { key: 'carbohydrate_g', re: /\b(total\s*)?carbo\s*hydrates?\b|\bcarbs?\b/i },
  { key: 'protein_g', re: /\bproteins?\b/i },
  { key: 'cholesterol', re: /\bcholesterol\b/i, ignore: true },
  { key: 'sodium_mg', re: /\bsodium\b/i },
  { key: 'salt_g', re: /\bsalt\b/i },
  { key: 'energy', re: /\b(energy|calories?|kcal|kj)\b/i },
];

// Fix OCR look-alikes only inside tokens that already contain a digit: "1OOO" -> "1000", "8.Z" left alone.
function fixDigits(s) {
  return s.replace(/[0-9OoIlS|][0-9OoIlS|.,]*/g, (tok) => {
    // A token counts as numeric if it has a digit, or is look-alikes around a decimal point ("O.l").
    if (!/\d/.test(tok) && !/^[OoIl|]+[.,][OoIl|]+$/.test(tok)) return tok;
    return tok.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5');
  });
}

function toNumber(str) {
  let s = str.trim();
  if (/^\d{1,3},\d{3}$/.test(s)) s = s.replace(',', ''); // 1,000 -> thousands separator
  else s = s.replace(',', '.'); // 8,2 -> decimal comma
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Numbers on a line after the label, with any unit printed right after them. "%" values are skipped.
function numbersIn(rest) {
  const out = [];
  const re = /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(kcal|kj|mg|mcg|µg|g|%)?(?![\d])/gi;
  for (const m of rest.matchAll(re)) {
    const unit = (m[2] || '').toLowerCase();
    if (unit === '%') continue;
    const n = toNumber(m[1]);
    if (n !== null) out.push({ n, unit });
  }
  return out;
}

function labelUnit(label) {
  const m = label.match(/\((\s*(kcal|kj|mg|mcg|µg|g)\s*)\)|\b(kcal|kj|mg|g)\b\s*$/i);
  return m ? (m[2] || m[3] || '').toLowerCase() : '';
}

// Find which number column is per 100 g/ml, from a header line such as "Per 100 g  Per serving (30 g)  %RDA".
function detectColumns(lines) {
  for (const line of lines) {
    const l = line.toLowerCase();
    const per100 = l.search(/(per\s*)?100\s*(g|gm|ml|grams?)\b/);
    const serving = l.search(/serv(ing|e)|per\s*pack|per\s*portion|per\s*sachet|per\s*piece/);
    if (per100 < 0 && serving < 0) continue;
    const unit = /100\s*ml/.test(l) ? 'per_100ml' : 'per_100g';
    const sizeMatch = line.match(/serv(?:ing|e)[^0-9]*(\d+(?:[.,]\d+)?\s*(?:g|ml))/i);
    const servingSize = sizeMatch ? sizeMatch[1].replace(/\s+/g, ' ') : null;
    if (per100 >= 0 && serving >= 0) return { basis: unit, column: per100 < serving ? 0 : 1, servingSize };
    if (per100 >= 0) return { basis: unit, column: 0, servingSize: null };
    return { basis: 'per_serving', column: 0, servingSize };
  }
  return null;
}

function round(n, dp = 2) {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

export function parseNutritionText(raw) {
  const values = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, null]));
  const warnings = [];
  if (typeof raw !== 'string' || !raw.trim()) {
    return { values, basis: 'unknown', servingSize: null, warnings: ['No nutrition text to read.'] };
  }

  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const cols = detectColumns(lines);
  let basis = cols ? cols.basis : 'unknown';
  const column = cols ? cols.column : 0;
  const servingSize = cols ? cols.servingSize : null;
  if (!cols) warnings.push('Could not find a "per 100 g" heading; the first number on each line was used. Please check.');
  if (basis === 'per_serving') {
    warnings.push('Only per-serving values were found. The cut-offs are per 100 g / 100 ml, so the verdict may not be accurate.');
  }

  let kj = null;
  for (const line of lines) {
    const fixed = fixDigits(line);
    const row = ROWS.find((r) => r.re.test(fixed));
    if (!row || row.ignore) continue;
    // Skip header-like lines ("Per 100 g", "Nutritional information").
    if (/^(nutrition(al)?\s+(information|facts|value)|per\s+100)/i.test(fixed)) continue;

    const m = fixed.match(row.re);
    const labelEnd = m.index + m[0].length;
    // Include a bracketed unit right after the label, e.g. "Sodium (mg)".
    const unitBracket = fixed.slice(labelEnd).match(/^\s*\(\s*(kcal|kj|mg|mcg|µg|g)\s*\)/i);
    const label = fixed.slice(0, labelEnd) + (unitBracket ? unitBracket[0] : '');
    const rest = fixed.slice(label.length);
    const nums = numbersIn(rest);
    if (!nums.length) continue;
    const lUnit = labelUnit(label);

    if (row.key === 'energy') {
      const kcalNums = nums.filter((x) => x.unit === 'kcal');
      const kjNums = nums.filter((x) => x.unit === 'kj');
      const at = (arr) => arr[Math.min(column, arr.length - 1)].n;
      const isKjLabel = lUnit === 'kj' || (/\bkj\b/i.test(label) && !/kcal/i.test(label));
      let pick = null;
      if (kcalNums.length) pick = at(kcalNums);
      else if (kjNums.length) kj = kj ?? at(kjNums);
      else if (isKjLabel) kj = kj ?? at(nums);
      else pick = at(nums);
      if (pick !== null && values.energy_kcal === null) values.energy_kcal = pick;
      continue;
    }

    if (values[row.key] !== null) continue; // first match wins
    const unitless = nums.filter((x) => !x.unit || ['g', 'mg', 'mcg', 'µg'].includes(x.unit));
    if (!unitless.length) continue;
    if (column >= unitless.length) {
      warnings.push(`Only one value found for ${row.key.replace(/_/g, ' ')}; it was used. Please check it is per 100 g.`);
    }
    const chosen = unitless[Math.min(column, unitless.length - 1)];
    let n = chosen.n;
    const unit = chosen.unit || lUnit;

    if (row.key === 'sodium_mg') {
      if (unit === 'g') n *= 1000;
      else if (unit === 'mcg' || unit === 'µg') n /= 1000;
    } else if (unit === 'mg') {
      n /= 1000; // a gram nutrient printed in mg
    }
    values[row.key] = round(n, row.key === 'sodium_mg' ? 1 : 2);
  }

  if (values.energy_kcal === null && kj !== null) {
    values.energy_kcal = round(kj / KJ_PER_KCAL, 0);
    warnings.push(`Energy was printed only in kJ (${kj} kJ); converted to about ${values.energy_kcal} kcal.`);
  }

  if (values.sodium_mg === null && values.salt_g !== null) {
    values.sodium_mg = round(values.salt_g * SODIUM_MG_PER_G_SALT, 0);
    warnings.push(`Only salt was printed (${values.salt_g} g); sodium was converted to about ${values.sodium_mg} mg (salt x ${SODIUM_MG_PER_G_SALT}).`);
  }

  if (values.saturated_fat_g !== null && values.total_fat_g !== null && values.saturated_fat_g > values.total_fat_g) {
    warnings.push('Saturated fat is larger than total fat. One of them was probably misread.');
  }

  if (values.added_sugar_g === null && values.total_sugar_g !== null) {
    warnings.push('Added sugar is not declared. Total sugar is shown but is not used as added sugar.');
  }

  return { values, basis, servingSize, warnings };
}

// The subset of values the engine reads, with nulls left out.
export function toEngineNutrition(values) {
  const keys = ['energy_kcal', 'sodium_mg', 'saturated_fat_g', 'added_sugar_g', 'trans_fat_g', 'total_fat_g'];
  const out = {};
  for (const k of keys) {
    const v = values ? values[k] : null;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

export default parseNutritionText;
