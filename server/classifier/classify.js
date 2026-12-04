'use strict';
// Label classifier. Plain Node, no dependencies.
// Loads the eight JSON datasets from ./datasets (or DATA_DIR) and returns a verdict per layer.
const fs = require('fs');
const path = require('path');

const LEVEL = { green: 0, yellow: 1, red: 2 };
const NAME = ['green', 'yellow', 'red'];

function loadData(dir) {
  dir = dir || process.env.DATA_DIR || path.join(__dirname, 'datasets');
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  // Open Food Facts snapshot: optional. Identification only; it never decides a status or a colour.
  const rdOpt = (f) => (fs.existsSync(path.join(dir, f)) ? rd(f) : null);
  return {
    off: rdOpt('off_ingredients_identification.json'),
    offAdditives: rdOpt('off_additives_names.json'),
    offMap: rdOpt('off_processing_map.json'),
    additives: rd('additives.json').additives,
    ingredients: rd('ingredients.json').ingredients,
    thresholds: rd('nutrient_thresholds.json'),
    markers: rd('processing_markers.json'),
    rules: rd('fssai_category_rules.json'),
    prohibited: rd('prohibited_substances.json'),
    insList: rd('ins_identification.json').ins_list,
    notes: rd('fssai_notes.json'),
    groups: rd('fssai_annexure1_reference.json').additive_groups,
  };
}

// ---------- small helpers ----------
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reCache = new Map();
function wordRe(alias) {
  if (!reCache.has(alias)) reCache.set(alias, new RegExp('(^|[^a-z0-9])' + esc(alias) + '(?:s|es)?($|[^a-z0-9])', 'i'));
  return reCache.get(alias);
}
// Name key for Open Food Facts lookups: lower-case, accents stripped, punctuation collapsed to single spaces.
// Shared by tools/build_off_index.js so index keys and label text are normalised the same way.
const normName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const ncode = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
const codeVariants = (s) => { const a = ncode(s); return [...new Set([a, a.replace(/[()]/g, '')])]; };

function matchingParen(s, open) {
  let d = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '(' || s[i] === '[') d++;
    else if (s[i] === ')' || s[i] === ']') { d--; if (d === 0) return i; }
  }
  return -1;
}
function splitTop(text) {
  const out = []; let d = 0, cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') d++;
    if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
    const amp = d === 0 && ch === '&' && text[i - 1] === ' ' && text[i + 1] === ' ';
    if ((ch === ',' || ch === ';' || amp) && d === 0) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// ---------- category handling ----------
function codesIn(label) {
  const head = String(label).split('(')[0];
  return (head.match(/\b\d{1,2}(?:\.\d+){0,4}\b/g) || []);
}
function relation(prod, row) {
  if (prod === row) return 'exact';
  if (prod.startsWith(row + '.')) return 'ancestor';
  if (row.startsWith(prod + '.')) return 'descendant';
  return null;
}
function productCodes(input, data) {
  if (input.fssaiCategory) return [].concat(input.fssaiCategory);
  return data.rules.project_category_to_fssai_category[input.category] || [];
}

// ---------- functional classes ----------
const FN_KEYS = [
  ['anticaking', 'Anticaking agent'], ['sweetener', 'Sweetener'], ['colour', 'Colour'], ['colourant', 'Colour'],
  ['preservative', 'Preservative'], ['antioxidant', 'Antioxidant'], ['emulsif', 'Emulsifier'],
  ['thickener', 'Thickener'], ['stabil', 'Stabilizer'], ['acidity', 'Acidity regulator'],
  ['flavour enhancer', 'Flavour enhancer'], ['flavour_enhancer', 'Flavour enhancer'], ['sequestrant', 'Sequestrant'],
  ['humectant', 'Humectant'], ['flour treatment', 'Flour treatment agent'], ['flour_treatment', 'Flour treatment agent'],
  ['firming', 'Firming agent'], ['gelling', 'Gelling agent'], ['raising', 'Raising agent'], ['glazing', 'Glazing agent'],
  ['modified_starch', 'Thickener'],
];
function fnClasses(str) {
  const s = String(str || '').toLowerCase(); const out = new Set();
  for (const [k, v] of FN_KEYS) if (s.includes(k)) out.add(v);
  return out;
}
const CLASS_TO_MARKER = {
  Emulsifier: 'emulsifier_stabilizer', Thickener: 'emulsifier_stabilizer', Stabilizer: 'emulsifier_stabilizer',
  'Acidity regulator': 'acidity_regulator', Preservative: 'preservative', Colour: 'artificial_colour',
  'Flavour enhancer': 'flavour_enhancer', Sequestrant: 'sequestrant_humectant', Humectant: 'sequestrant_humectant',
  'Flour treatment agent': 'flour_treatment_agent',
};

// ---------- indexes ----------
function buildIndex(data) {
  const byCode = new Map(), names = [];
  for (const a of data.additives) {
    if (a.ins_code) for (const v of codeVariants(a.ins_code)) byCode.set(v, a);
    for (const n of [a.name, ...(a.aliases || [])]) {
      const t = String(n).toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim();
      if (t.length >= 5) names.push([t, a]);
    }
  }
  names.sort((x, y) => y[0].length - x[0].length);
  const insByCode = new Map();
  for (const r of data.insList) for (const v of codeVariants(r.ins)) if (!insByCode.has(v)) insByCode.set(v, r);
  const ingAliases = [];
  for (const g of data.ingredients) for (const al of g.aliases) ingAliases.push([al.toLowerCase(), g]);
  ingAliases.sort((x, y) => y[0].length - x[0].length);
  // Open Food Facts lookups (null when the snapshot is absent).
  const offLookup = data.off && data.off.lookup ? data.off.lookup : null;
  const offEntries = data.off && data.off.entries ? data.off.entries : null;
  const offAdditiveByName = data.offAdditives && data.offAdditives.byName ? data.offAdditives.byName : null;
  // The processing map counts only after the owner has approved it.
  const offMarkers = data.offMap && data.offMap._meta && data.offMap._meta.approved_by_owner === true && Array.isArray(data.offMap.entries)
    ? data.offMap.entries.filter((e) => e && e.off_id && e.marker) : [];
  return { byCode, names, insByCode, ingAliases, offLookup, offEntries, offAdditiveByName, offMarkers };
}

// ---------- label parsing ----------
const CLASS_WORDS = ['acidity regulators', 'acidity regulator', 'thickeners', 'thickener', 'stabilizers', 'stabilisers', 'stabilizer', 'stabiliser',
  'humectants', 'humectant', 'emulsifiers', 'emulsifier', 'emulsifying salts', 'emulsifying salt', 'colours', 'colour', 'colors', 'color',
  'flavour enhancers', 'flavour enhancer', 'flavor enhancers', 'flavor enhancer', 'preservatives', 'preservative', 'antioxidants', 'antioxidant',
  'sweeteners', 'sweetener', 'artificial sweetener', 'raising agents', 'raising agent', 'anticaking agent', 'anti-caking agent', 'sequestrant',
  'flour treatment agent', 'firming agent', 'gelling agent', 'glazing agent'];
const CODE_PREFIXED = /(?:\bins\b|\be)\s*-?\s*(\d{3,4}\s*[a-z]?(?:\s*\([ivx]+\))?)/gi;
const CODE_BARE = /^(\d{3,4}\s*[a-z]?(?:\s*\([ivx]+\))?)$/i;

function headOf(tok) { const i = tok.indexOf('('); return (i < 0 ? tok : tok.slice(0, i)).trim().toLowerCase().replace(/^[a-z ]{2,20}:\s*/, ''); }
function innerOf(tok) {
  const i = tok.indexOf('('); if (i < 0) return '';
  const j = matchingParen(tok, i); return tok.slice(i + 1, j < 0 ? undefined : j);
}

function parseLabel(text) {
  const items = []; // {type:'ingredient'|'additive'|'unnamed_class', text, code, position, parent}
  const clean = String(text || '').replace(/\.\s*(contains|may contain)\b.*$/i, '').replace(/\s+/g, ' ');
  function walk(str, pos, depthTag, parentIdx) {
    const toks = splitTop(str);
    toks.forEach((raw, i) => {
      const position = pos != null ? pos : i + 1; const sub = depthTag === 1;
      const tok = raw.replace(/^[A-Za-z ]{2,20}:\s*/, '');
      const head = headOf(raw).replace(/^(permitted|added|natural)\s+/, '');
      if (/^(more|others?|etc\.?)$/i.test(tok.trim())) return;
      const inner = innerOf(tok);
      const isClass = CLASS_WORDS.some((w) => head === w || head.startsWith(w + ' '));
      if (isClass) {
        if (!inner.trim()) { items.push({ type: 'unnamed_class', text: tok, className: head, position }); return; }
        for (const sub of splitTop(inner)) {
          const m = sub.match(CODE_BARE);
          const pm = [...sub.matchAll(CODE_PREFIXED)];
          if (m) items.push({ type: 'additive', text: sub, code: m[1], className: head, position });
          else if (pm.length) pm.forEach((x) => items.push({ type: 'additive', text: sub, code: x[1], className: head, position }));
          else items.push({ type: 'additive', text: sub.replace(/\(.*?\)/g, '').trim(), code: null, className: head, position });
        }
        return;
      }
      const pm = [...tok.matchAll(CODE_PREFIXED)];
      const bare = inner && inner.match(CODE_BARE);
      if (pm.length || bare) {
        const codes = pm.length ? pm.map((x) => x[1]) : [bare[1]];
        codes.forEach((c) => items.push({ type: 'additive', text: tok, code: c, className: null, position }));
        return;
      }
      if (inner && inner.includes(',')) { // compound ingredient
        items.push({ type: 'ingredient', text: tok.slice(0, tok.indexOf('(')).trim(), position, compound: true });
        walk(inner, position, 1, items.length - 1);
        return;
      }
      items.push({ type: 'unknown', text: tok, position, sub, parent: parentIdx });
    });
  }
  walk(clean, null, 0);
  return { items, topLevelCount: splitTop(clean).length, cleaned: clean };
}

// ---------- additive evaluation ----------
// Group names in Appendix A tables (SORBATES, PHOSPHATES...) cover several INS codes with one limit.
// Group rows are stored under one representative entry, marked 'via <GROUP> group'.
const GROUP_REP = { SORBATES: '202', BENZOATES: '211', SULFITES: '220', PHOSPHATES: '451(i)', SACCHARINS: '954', NITRITES: '250', POLYSORBATES: '432', TOCOPHEROLS: '307a', RIBOFLAVINS: '101' };
function groupEntry(code, insRow, idx, data) {
  if (!code) return null;
  const cv = codeVariants(code);
  for (const [g, members] of Object.entries(data.groups || {})) {
    if (!GROUP_REP[g] || !members.some((m) => codeVariants(m).some((v) => cv.includes(v)))) continue;
    const rep = idx.byCode.get(codeVariants(GROUP_REP[g])[0]);
    if (!rep) continue;
    return Object.assign({}, rep, {
      name: (insRow ? insRow.name : rep.name) + ' (member of ' + g + ' group)', ins_code: code,
      functional_class: insRow ? insRow.function : rep.functional_class,
      category_limits: rep.category_limits.filter((r) => new RegExp('via ' + g + ' group', 'i').test(r.limit)),
      viaGroup: g,
    });
  }
  return null;
}
function findAdditive(item, idx) {
  if (item.code) for (const v of codeVariants(item.code)) if (idx.byCode.has(v)) return { entry: idx.byCode.get(v), by: 'code' };
  const t = String(item.text || '').toLowerCase();
  for (const [n, a] of idx.names) if (wordRe(n).test(t)) return { entry: a, by: 'name' };
  return null;
}
function permissionFor(entry, prodCodes) {
  const exact = [], partial = [];
  for (const row of entry.category_limits || []) {
    for (const rc of codesIn(row.category)) for (const pc of prodCodes) {
      const rel = relation(pc, rc);
      if (rel === 'exact' || rel === 'ancestor') exact.push(row);
      else if (rel === 'descendant') partial.push(row);
    }
  }
  return { exact: [...new Set(exact)], partial: [...new Set(partial)] };
}
function splitConditions(rows, input, data) {
  const sat = new Set([...((data.rules.conditions_satisfied_by_product_type || {})[input.category] || []), ...(input.satisfiedNotes || [])]);
  const un = [], co = [];
  for (const r of rows) {
    const bad = (r.notes || []).filter((n) => data.notes.notes[n] && data.notes.notes[n].restrictive && !sat.has(n));
    (bad.length ? co : un).push({ row: r, conditions: bad.map((n) => data.notes.notes[n].text) });
  }
  return { un, co };
}
const fmtRow = (r) => r.limit + (r.notes && r.notes.length ? ' [' + r.notes.join(',') + ']' : '') + ' - ' + r.category.split(' ')[0];
function noAdditiveHit(prodCodes, input, data, classes) {
  for (const c of data.rules.lookup_rules.rule_7_no_additive_categories.categories) {
    for (const rc of codesIn(c.category)) for (const pc of prodCodes) {
      const rel = relation(pc, rc);
      if (rel !== 'exact' && rel !== 'ancestor') continue;
      if (c.hard_flag_safe === true) return c;
      if (c.hard_flag_safe === 'dahi_only' && input.soldAs === 'dahi') return c;
      if (c.hard_flag_safe === 'colours_only' && classes.has('Colour') && /iced tea/i.test(input.soldAs || '')) return c;
    }
  }
  return null;
}
const GENERAL_ANTICAKING = ['salt', 'onion powder', 'garlic powder', 'fruit powder', 'soup powder'];

function evaluateAdditive(item, ctx) {
  const { data, idx, prodCodes, carryCodes, input } = ctx;
  let found = findAdditive(item, idx);
  // An additive named without a number: Open Food Facts supplies the INS code; the status still comes from FSSAI data.
  if (!found && !item.code) {
    const code = offAdditiveCode(item.text, idx);
    if (code) {
      item = Object.assign({}, item, { code, codeVia: 'open_food_facts' });
      found = findAdditive(item, idx);
    }
  }
  const out = { label: item.text, code: item.code || null, className: item.className || null, position: item.position };
  if (item.codeVia) out.codeVia = item.codeVia;
  let entry = found && found.entry;
  let insRow = null;
  if (item.code) for (const v of codeVariants(item.code)) if (!insRow && idx.insByCode.has(v)) insRow = idx.insByCode.get(v);
  if (!entry) { const ge = groupEntry(item.code, insRow, idx, data); if (ge) entry = ge; }
  const fnSource = entry ? entry.functional_class : (insRow ? insRow.function : item.className || '');
  const classes = fnClasses(fnSource);
  if (!classes.size && item.className) fnClasses(item.className).forEach((c) => classes.add(c));
  out.classes = [...classes];
  out.artificial = !!(entry && /artificial/.test(entry.functional_class));
  if (entry) { out.name = entry.name; out.ins = entry.ins_code; } else if (insRow) { out.name = insRow.name; out.ins = insRow.ins; }

  // 1. hard prohibitions
  if (entry && (entry.fssai_status === 'prohibited' || entry.fssai_status === 'not_an_approved_additive')) {
    out.status = 'prohibited'; out.layerColor = 'red';
    out.detail = entry.fssai_status === 'prohibited' ? 'Explicitly prohibited by FSSAI (see prohibited_substances.json).' : 'Not an approved additive (closed colour list, regulation 3.1.2).';
    return out;
  }
  if (entry && entry.fssai_status === 'not_listed_in_appendix_a') {
    out.status = 'not_permitted'; out.layerColor = 'red'; out.detail = 'Not listed in Appendix A permitted tables.'; return out;
  }
  // 2. general regulation: anticaking in salt etc.
  const cats = (prodCodes || []).join(',');
  const soldAs = String(input.soldAs || '').toLowerCase();
  if (classes.has('Anticaking agent') && (/^12\.1/.test(cats) || GENERAL_ANTICAKING.includes(soldAs))) {
    out.status = 'permitted_general_regulation'; out.layerColor = 'green';
    out.detail = 'Anticaking agents are allowed in table salt, onion/garlic/fruit/soup powder (regulation 3.1.7: up to 2.0 percent; ferrocyanides up to 10 mg/kg in salt).';
    return out;
  }
  // 3. no-additive categories
  const hit = noAdditiveHit(prodCodes || [], input, data, classes);
  if (hit) {
    out.status = 'not_permitted_in_category'; out.layerColor = 'red';
    out.detail = 'Appendix A permits no additives in ' + hit.category + '.'; return out;
  }
  // 4. permission rows
  if (entry) {
    const useCodes = carryCodes && carryCodes.length ? carryCodes : prodCodes;
    const p = permissionFor(entry, useCodes);
    if (p.exact.length) {
      const sp = splitConditions(p.exact, input, data);
      if (sp.un.length) {
        out.status = carryCodes && carryCodes.length ? 'permitted_via_carry_over' : 'permitted';
        out.layerColor = 'green';
        out.limits = sp.un.map((x) => fmtRow(x.row));
        out.detail = 'Limit row found for this category' + (carryCodes && carryCodes.length ? ' via a component category' : '') + '.';
        return out;
      }
      out.status = 'permitted_with_conditions'; out.layerColor = 'yellow';
      out.limits = sp.co.map((x) => fmtRow(x.row));
      out.conditions = [...new Set(sp.co.flatMap((x) => x.conditions))];
      out.detail = 'Listed for this category only under a condition that a label cannot confirm: ' + out.conditions.join(' / ');
      return out;
    }
    if (p.partial.length) {
      out.status = 'permitted_for_subcategory_only'; out.layerColor = 'yellow';
      out.limits = p.partial.map((r) => r.limit + ' - ' + r.category.split(' ').slice(0, 2).join(' '));
      out.detail = 'Dataset has rows for a sub-category of this product only; check the exact product type.'; return out;
    }
    const rel = (data.rules.related_categories || {})[input.category];
    if (rel) {
      const pr = permissionFor(entry, rel.codes);
      if (pr.exact.length) {
        out.status = 'listed_in_related_category'; out.layerColor = 'yellow';
        out.limits = pr.exact.map((x) => x.limit + ' - ' + x.category.split(' ')[0]);
        out.detail = 'No row for this exact category, but it is listed for a related one (' + rel.codes.join(', ') + '). ' + rel.why + ' Not treated as permission.';
        return out;
      }
    }
    out.status = 'no_row_for_category'; out.layerColor = 'yellow';
    out.detail = 'Additive is in the dataset but no row covers this product category. This may be a gap in the dataset, not a violation.';
    return out;
  }
  if (insRow) {
    out.status = 'identified_unverified'; out.layerColor = 'yellow';
    out.detail = 'Identified from the FSSAI Compendium INS list (' + insRow.function + ') but no permission data for it in this dataset.'; return out;
  }
  out.status = 'unrecognized'; out.layerColor = 'yellow';
  out.detail = item.type === 'unnamed_class' ? 'Class named without a specific additive (' + item.className + '); cannot be checked.' : 'Not found in the dataset or the INS list; flagged for manual review.';
  return out;
}

// ---------- layers ----------
function nutritionLayer(input, data) {
  const n = input.nutrition || {};
  const tcat = data.thresholds.categories[input.category] || data.thresholds.categories.default;
  const unit = input.category === 'beverages' ? '100ml' : '100g';
  const g = (k) => tcat[k + '_per_' + unit] != null ? tcat[k + '_per_' + unit] : data.thresholds.categories.default[k + '_per_100g'];
  const defs = [
    ['Added sugar', 'added_sugar_g', 'added_sugar_high_g', 'g'],
    ['Saturated fat', 'saturated_fat_g', 'saturated_fat_high_g', 'g'],
    ['Sodium', 'sodium_mg', 'sodium_high_mg', 'mg'],
  ];
  const rows = []; let highCount = 0; const notes = [];
  for (const [label, key, tk, u] of defs) {
    const thr = g(tk); const v = n[key];
    let verdict = 'not declared';
    if (v != null) { verdict = v > thr ? 'High' : (v > thr * 0.5 ? 'Moderate' : 'Low'); if (verdict === 'High') highCount++; }
    rows.push({ nutrient: label, value: v == null ? null : v + ' ' + u, cutoff: '>' + thr + ' ' + u, verdict });
  }
  let color = highCount >= 2 ? 'red' : highCount === 1 ? 'yellow' : 'green';
  if (n.trans_fat_g != null && n.total_fat_g) {
    const pct = (n.trans_fat_g / n.total_fat_g) * 100;
    rows.push({ nutrient: 'Trans fat', value: n.trans_fat_g + ' g (' + pct.toFixed(1) + '% of fat)', cutoff: '>2% of total fat', verdict: pct > 2 ? 'High' : 'Low' });
    if (pct > 2) { color = 'red'; notes.push('Trans fat above 2% of total fat (hard flag).'); }
  }
  if (input.category === 'beverages' && input.perServingKcal != null && input.perServingKcal < 80) {
    color = 'green'; notes.push('Beverage under 80 kcal per serving: exempt from colour coding in the draft rule.');
  }
  if (n.energy_kcal != null) notes.push('Energy ' + n.energy_kcal + ' kcal per ' + unit + ' is shown for information only and never drives the colour.');
  const unverified = tcat.verify_needed !== false;
  if (unverified) notes.push('Cut-offs are reconstructed from the draft HFSS proposal and are not verified against a final FSSAI schedule.');
  return { rows, color, highCount, notes, thresholdsVerified: !unverified };
}

function additiveLayer(items, ctx) {
  const evals = items.filter((i) => i.type === 'additive' || i.type === 'unnamed_class').map((i) => evaluateAdditive(i, ctx));
  // prohibited names printed anywhere in the text
  const full = ctx.cleaned.toLowerCase();
  for (const p of ctx.data.prohibited.items) {
    const names = [p.name, ...(p.aliases || [])].map((s) => s.toLowerCase());
    if (names.some((n) => wordRe(n).test(full)) && !evals.some((e) => e.status === 'prohibited' && names.some((n) => (e.name || '').toLowerCase().includes(n)))) {
      evals.push({ label: p.name, name: p.name, status: 'prohibited', layerColor: 'red', classes: [], detail: p.legal_basis });
    }
  }
  const summary = {};
  for (const e of evals) {
    for (const c of e.classes) { const k = (e.artificial && c === 'Sweetener' ? 'Artificial sweetener' : c); summary[k] = (summary[k] || 0) + 1; }
  }
  let color = 'green';
  for (const e of evals) if (LEVEL[e.layerColor] > LEVEL[color]) color = e.layerColor;
  return { items: evals, summary, color };
}

// ---------- Open Food Facts identification (identifies only; never judges) ----------
// Keys tried in order: the text, the text without bracketed parts, then a simple singular.
function offKeys(text) {
  const base = String(text || '');
  const keys = [normName(base), normName(base.replace(/\(.*?\)/g, ' '))];
  for (const k of [...keys]) if (k.endsWith('s') && k.length > 4) keys.push(k.slice(0, -1));
  return [...new Set(keys.filter((k) => k.length >= 3))];
}
function offIdentify(text, idx) {
  if (!idx.offLookup || !idx.offEntries) return null;
  for (const k of offKeys(text)) {
    const id = idx.offLookup[k];
    const e = id && idx.offEntries[id];
    if (e) {
      const parent = e.parents && e.parents[0] && idx.offEntries[e.parents[0]];
      return { id, name: e.name, parents: e.parents || [], category: parent ? parent.name : null };
    }
  }
  return null;
}
function offAdditiveCode(text, idx) {
  if (!idx.offAdditiveByName) return null;
  for (const k of offKeys(text)) if (idx.offAdditiveByName[k]) return idx.offAdditiveByName[k];
  return null;
}

const INFORMATIONAL = new Set(['neutral', 'dairy_fat', 'whole_natural_ingredient', 'whole_grain', 'acidulant', 'dairy_derivative', 'protein_isolate',
  'processing_aid', 'protein_additive', 'dairy_derivative/protein_isolate']);
function ingredientLayer(items, idx, topLevelCount) {
  const out = []; let color = 'green'; const reasons = [];
  const matchedByIdx = {};
  for (let ii = 0; ii < items.length; ii++) {
    const it = items[ii];
    if (it.type === 'additive' || it.type === 'unnamed_class') continue;
    if (it.parent != null && matchedByIdx[it.parent] && matchedByIdx[it.parent].category === 'whole_natural_ingredient') continue;
    const t = String(it.text || '').toLowerCase();
    let best = null;
    for (const [al, g] of idx.ingAliases) if (wordRe(al).test(t)) { best = g; break; }
    matchedByIdx[ii] = best;
    const top3 = it.position <= 3 && !it.sub; const rec = { text: it.text, position: it.position, top3, sub: !!it.sub };
    if (best) {
      Object.assign(rec, { matched: best.canonical_name, category: best.category, tier: best.risk_tier, rationale: best.rationale, status: 'verified' });
      if (best.risk_tier === 'high') {
        const c = top3 ? 'red' : 'yellow';
        rec.layerColor = c;
        if (LEVEL[c] > LEVEL[color]) color = c;
        reasons.push({ color: c, text: best.canonical_name + (top3 ? ' is among the top 3 ingredients' : it.sub ? ' is present inside a compound ingredient' : ' is present (not in the top 3)') });
      } else if (best.risk_tier === 'moderate' && !INFORMATIONAL.has(best.category)) {
        rec.layerColor = 'yellow'; if (LEVEL.yellow > LEVEL[color]) color = 'yellow';
        reasons.push({ color: 'yellow', text: best.canonical_name + ' (moderate-risk ingredient)' });
      }
    } else {
      // Not in ingredients.json: try Open Food Facts identification. Identified items get no colour.
      const off = offIdentify(it.text, idx);
      if (off) Object.assign(rec, { status: 'identified_off', offId: off.id, offName: off.name, offParents: off.parents, offCategory: off.category });
      else rec.status = 'unclassified';
    }
    out.push(rec);
  }
  const unclassified = out.filter((o) => o.status === 'unclassified').length;
  return { items: out, color, reasons, unclassified, total: out.length };
}

function processingLayer(addEvals, ingItems, data, idx) {
  const hit = new Set();
  for (const e of addEvals) {
    for (const c of e.classes) {
      let m = CLASS_TO_MARKER[c];
      if (c === 'Sweetener' && e.artificial) m = 'artificial_sweetener';
      if (c === 'Colour' && !e.artificial) m = 'artificial_colour';
      if (m) hit.add(m);
    }
  }
  // Open Food Facts identified items: only through the owner-approved map, matched at the id or an ancestor.
  for (const g of ingItems) {
    if (g.status !== 'identified_off' || !idx.offMarkers || !idx.offMarkers.length) continue;
    const ids = [g.offId, ...(g.offParents || [])];
    for (const m of idx.offMarkers) {
      if (!ids.includes(m.off_id)) continue;
      if ((data.markers.marker_categories || []).some((mk) => mk.marker_category === m.marker)) {
        hit.add(m.marker);
        g.processingMarker = m.marker;
      }
    }
  }
  for (const g of ingItems) {
    if (!g.category) continue;
    const parts = g.category.split('/');
    for (const mk of data.markers.marker_categories) {
      const linked = (mk.linked_ingredient_categories || []).flatMap((x) => x.split('/'));
      if (parts.some((p) => linked.includes(p)) || (mk.linked_ingredient_categories || []).includes(g.category)) hit.add(mk.marker_category);
    }
  }
  const n = hit.size; const t = data.markers.thresholds;
  const level = n >= t.ultra_processed_min_markers ? 'Ultra-processed' : n > t.minimally_processed_max_markers ? 'Processed' : 'Minimally processed';
  return { markers: [...hit], count: n, level };
}

// ---------- public API ----------
function classify(input, data, idx) {
  data = data || loadData(); idx = idx || buildIndex(data);
  const prodCodes = productCodes(input, data);
  const carryCodes = input.componentCategories || null;
  const parsed = parseLabel(input.ingredientsText);
  // A plain list item that is not in ingredients.json but is an additive name in Open Food Facts
  // (e.g. "Monosodium Glutamate") is checked as an additive, against the FSSAI tables.
  if (idx.offAdditiveByName) {
    parsed.items = parsed.items.map((it) => {
      if (it.type !== 'unknown') return it;
      const t = String(it.text || '').toLowerCase();
      if (idx.ingAliases.some(([al]) => wordRe(al).test(t))) return it;
      const code = offAdditiveCode(it.text, idx);
      return code ? { type: 'additive', text: it.text, code, codeVia: 'open_food_facts', className: null, position: it.position } : it;
    });
  }
  const ctx = { data, idx, prodCodes, carryCodes, input, cleaned: parsed.cleaned };
  const nutrition = nutritionLayer(input, data);
  const additives = additiveLayer(parsed.items, ctx);
  const ingredients = ingredientLayer(parsed.items, idx, parsed.topLevelCount);
  const processing = processingLayer(additives.items, ingredients.items, data, idx);

  const layers = { nutrition: nutrition.color, additives: additives.color, ingredients: ingredients.color };
  let overall = 'green'; for (const k of Object.keys(layers)) if (LEVEL[layers[k]] > LEVEL[overall]) overall = layers[k];
  const reasons = [];
  if (nutrition.color !== 'green') {
    const hi = nutrition.rows.filter((r) => r.verdict === 'High').map((r) => r.nutrient.toLowerCase());
    reasons.push({ layer: 'nutrition', color: nutrition.color, text: hi.length >= 2 ? 'High in ' + hi.join(' and ') + ' (2+ nutrients of concern)' : 'High in ' + hi.join(', ') });
  }
  for (const e of additives.items) if (e.layerColor === 'red') reasons.push({ layer: 'additives', color: 'red', text: (e.name || e.label) + ': ' + e.detail });
  const yel = additives.items.filter((e) => e.layerColor === 'yellow');
  if (yel.length) reasons.push({ layer: 'additives', color: 'yellow', text: yel.length + ' additive(s) could not be fully verified (' + yel.map((e) => e.name || e.label).join('; ') + ')' });
  for (const col of ['red', 'yellow']) { const t = [...new Set(ingredients.reasons.filter((x) => x.color === col).map((x) => x.text))]; if (t.length) reasons.push({ layer: 'ingredients', color: col, text: t.join('; ') }); }
  reasons.sort((a, b) => LEVEL[b.color] - LEVEL[a.color]);

  const unverifiedAdd = additives.items.filter((e) => e.layerColor === 'yellow').length;
  const confidence = {
    thresholdsVerified: nutrition.thresholdsVerified,
    unverifiedAdditives: unverifiedAdd,
    unclassifiedIngredients: ingredients.unclassified + '/' + ingredients.total,
    level: (!nutrition.thresholdsVerified || unverifiedAdd > 0 || ingredients.unclassified / Math.max(1, ingredients.total) > 0.3) ? 'partial' : 'high',
  };
  return { overall, layers, reasons, nutrition, additives, ingredients, processing, confidence, productCodes: prodCodes };
}

module.exports = { loadData, buildIndex, classify, parseLabel, NAME, normName };
