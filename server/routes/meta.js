'use strict';
const express = require('express');

// Labels the UI shows for each nutrient. Numbers never live here: they come from the dataset.
const NUTRIENTS = [
  { key: 'energy_kcal', label: 'Energy', unit: 'kcal', highKey: null, informationOnly: true },
  { key: 'total_fat_g', label: 'Total fat', unit: 'g', highKey: null, informationOnly: true },
  { key: 'saturated_fat_g', label: 'Saturated fat', unit: 'g', highKey: 'saturated_fat_high' },
  { key: 'trans_fat_g', label: 'Trans fat', unit: 'g', highKey: null, transFlag: true },
  { key: 'added_sugar_g', label: 'Added sugar', unit: 'g', highKey: 'added_sugar_high', icmrTopic: 'added sugar' },
  { key: 'sodium_mg', label: 'Sodium', unit: 'mg', highKey: 'sodium_high', icmrTopic: 'salt and sodium' },
];

// Reads one category's cut-offs. Beverages are per 100 ml, everything else per 100 g.
function categoryCutoffs(cat, fallback) {
  const pick = (base) => {
    for (const basis of ['per_100g', 'per_100ml']) {
      const unitKey = Object.keys(cat).find((k) => k.startsWith(`${base}_`) && k.endsWith(basis));
      if (unitKey) return { value: cat[unitKey], basis: basis === 'per_100g' ? 'per 100 g' : 'per 100 ml', field: unitKey };
    }
    return null;
  };
  const transPct = cat.trans_fat_hard_flag_percent_of_total_fat ?? fallback.trans_fat_hard_flag_percent_of_total_fat;
  return {
    added_sugar_high: pick('added_sugar_high'),
    saturated_fat_high: pick('saturated_fat_high'),
    sodium_high: pick('sodium_high'),
    trans_fat_percent_of_total_fat: transPct ?? null,
    verify_needed: cat.verify_needed !== false,
    source: cat.source || null,
    fssai_category_match: cat.fssai_category_match || null,
  };
}

function buildNutritionReference(thresholds) {
  const m = thresholds._meta || {};
  const rda = m.fssai_rda_reference_confirmed || {};
  const icmr = m.icmr_nin_2024_anchors || {};
  const statements = Array.isArray(icmr.statements) ? icmr.statements : [];
  const categories = {};
  for (const [key, cat] of Object.entries(thresholds.categories)) {
    categories[key] = categoryCutoffs(cat, thresholds.categories.default || {});
  }
  return {
    dailyReference: { values: { ...rda, source: undefined }, source: rda.source || null, label: 'daily limit (FSSAI reference)' },
    icmrNin2024: {
      source: icmr.source || null,
      statements: statements.map((s) => ({ topic: s.topic, value: s.value, use: s.use })),
      discrepancy: icmr.discrepancy_to_report || null,
    },
    categories,
    nutrients: NUTRIENTS,
    scoringRule: m.scoring_rule || null,
    status: m.status || null,
  };
}

// FSSAI category codes a composite food can be made of (for the optional "components" ticks).
// Codes come from fssai_category_rules.json; names are taken from the limit rows where a clean one exists.
function buildComponentOptions(data) {
  const names = new Map();
  for (const a of data.additives) {
    for (const r of a.category_limits || []) {
      const s = String(r.category || '');
      const code = s.split(' ')[0];
      const name = s.slice(code.length).trim();
      if (code && name && !name.startsWith('(') && !names.has(code)) names.set(code, name.replace(/_/g, ' '));
    }
  }
  const map = (data.rules && data.rules.project_category_to_fssai_category) || {};
  return Object.entries(map)
    .filter(([, codes]) => Array.isArray(codes))
    .map(([group, codes]) => ({
      group: group.replace(/_/g, ' '),
      codes: codes.map((code) => ({ code, name: names.get(code) || null })),
    }));
}

function metaRouter(engine, { accounts = false } = {}) {
  const router = express.Router();
  const { data } = engine;
  const categories = Object.keys(data.thresholds.categories);
  const thresholdsVerified = categories.every((k) => data.thresholds.categories[k].verify_needed === false);
  const count = (v) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).filter((k) => k !== '_meta').length : 0);
  const body = {
    ok: true,
    categories,
    thresholdsVerified,
    dataVersion: engine.version,
    datasets: {
      additives: count(data.additives),
      additiveLimitRows: data.additives.reduce((n, a) => n + (Array.isArray(a.limits) ? a.limits.length : Array.isArray(a.category_limits) ? a.category_limits.length : 0), 0),
      ingredients: count(data.ingredients),
      insIdentification: count(data.insList),
      prohibited: Array.isArray(data.prohibited.items) ? data.prohibited.items.length : 0,
      notes: data.notes && data.notes.notes ? count(data.notes.notes) : 0,
    },
    nutritionReference: buildNutritionReference(data.thresholds),
    componentOptions: buildComponentOptions(data),
    accounts: { enabled: accounts },
    // Whether the Gemini fallback is available, and whether the consent dialog must mention free-tier data use.
    gemini: {
      enabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL),
      freeTier: process.env.GEMINI_TIER !== 'paid',
    },
  };
  router.get('/', (_req, res) => res.json(body));
  return router;
}

module.exports = metaRouter;
module.exports.buildNutritionReference = buildNutritionReference;
