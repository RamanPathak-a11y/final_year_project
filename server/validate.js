'use strict';
// Validates and cleans the body of POST /api/analyze before it reaches the engine.
// Unknown fields are ignored. Returns { ok: true, input, notes } or { ok: false, errors }.

const MAX_INGREDIENTS_CHARS = 5000;

// Upper bounds are physical sanity limits per 100 g / 100 ml, not health judgements.
const NUTRIENT_LIMITS = {
  energy_kcal: 900, // pure fat is about 900 kcal per 100 g
  total_fat_g: 100,
  saturated_fat_g: 100,
  trans_fat_g: 100,
  added_sugar_g: 100,
  sodium_mg: 40000, // pure salt is about 39,300 mg sodium per 100 g
};

const FSSAI_CODE = /^\d{1,2}(\.\d{1,2}){0,4}$/;

function checkNutrition(raw, errors) {
  const out = {};
  if (raw === undefined || raw === null) return out;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push('nutrition must be an object of numbers.');
    return out;
  }
  for (const [key, max] of Object.entries(NUTRIENT_LIMITS)) {
    const v = raw[key];
    if (v === undefined || v === null || v === '') continue; // "not declared"
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      errors.push(`nutrition.${key} must be a number.`);
    } else if (v < 0) {
      errors.push(`nutrition.${key} cannot be negative.`);
    } else if (v > max) {
      errors.push(`nutrition.${key} is ${v}, which is more than is physically possible per 100 g (${max}).`);
    } else {
      out[key] = v;
    }
  }
  if (out.saturated_fat_g !== undefined && out.total_fat_g !== undefined && out.saturated_fat_g > out.total_fat_g) {
    errors.push('nutrition.saturated_fat_g cannot be more than total_fat_g.');
  }
  return out;
}

function optionalString(v, name, max, errors) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string' || v.length > max) {
    errors.push(`${name} must be a string of at most ${max} characters.`);
    return undefined;
  }
  return v.trim();
}

function validateAnalyze(body, categories) {
  const errors = [];
  const notes = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  let category = body.category;
  if (typeof category !== 'string' || !categories.includes(category)) {
    if (category !== undefined) notes.push(`Unknown category "${String(category).slice(0, 40)}"; used "default".`);
    category = 'default';
  }

  const ingredientsText = body.ingredientsText === undefined ? '' : body.ingredientsText;
  if (typeof ingredientsText !== 'string') {
    errors.push('ingredientsText must be a string.');
  } else if (ingredientsText.length > MAX_INGREDIENTS_CHARS) {
    errors.push(`ingredientsText is too long (${ingredientsText.length} characters; the limit is ${MAX_INGREDIENTS_CHARS}).`);
  }

  const nutrition = checkNutrition(body.nutrition, errors);

  const input = { category, ingredientsText: typeof ingredientsText === 'string' ? ingredientsText : '', nutrition };

  const fssaiCategory = optionalString(body.fssaiCategory, 'fssaiCategory', 20, errors);
  if (fssaiCategory !== undefined) {
    if (FSSAI_CODE.test(fssaiCategory)) input.fssaiCategory = fssaiCategory;
    else errors.push('fssaiCategory must look like "1.6.4".');
  }

  const soldAs = optionalString(body.soldAs, 'soldAs', 50, errors);
  if (soldAs !== undefined) input.soldAs = soldAs.toLowerCase();

  if (body.componentCategories !== undefined && body.componentCategories !== null) {
    const cc = body.componentCategories;
    if (!Array.isArray(cc) || cc.length > 10 || !cc.every((c) => typeof c === 'string' && FSSAI_CODE.test(c))) {
      errors.push('componentCategories must be a list of up to 10 FSSAI codes such as "1.6.4".');
    } else if (cc.length) {
      input.componentCategories = [...new Set(cc)];
    }
  }

  if (body.perServingKcal !== undefined && body.perServingKcal !== null && body.perServingKcal !== '') {
    const v = body.perServingKcal;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 5000) {
      errors.push('perServingKcal must be a number between 0 and 5000.');
    } else {
      input.perServingKcal = v;
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, input, notes };
}

module.exports = { validateAnalyze, NUTRIENT_LIMITS, MAX_INGREDIENTS_CHARS };
