#!/usr/bin/env node
'use strict';
// Builds the Open Food Facts IDENTIFICATION snapshot used by the classifier.
// OFF identifies ingredients; it never judges risk. Run by hand (npm run build:off), commit the output.
// Deploys never run this script.
//
//   node tools/build_off_index.js            download (cached), build, verify
//   node tools/build_off_index.js --inspect  download (cached) and print the structure only
//   node tools/build_off_index.js --refresh  ignore the cache and download again
//
// Optional: OFF_CONTACT="you@example.com" adds a contact to the User-Agent, as Open Food Facts asks.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { normName } = require('../server/classifier/classify');

const SCRIPT_VERSION = '1.0.2';
const SOURCES = {
  ingredients: 'https://static.openfoodfacts.org/data/taxonomies/ingredients.json',
  additives: 'https://static.openfoodfacts.org/data/taxonomies/additives.json',
};
const LICENCE = 'Contains information from Open Food Facts, available under the Open Database Licence (ODbL) v1.0: https://opendatacommons.org/licenses/odbl/1-0/';
const CACHE = path.join(__dirname, '.cache');
const OUT_DIR = path.join(__dirname, '..', 'server', 'classifier', 'datasets');
const OUT_ING = path.join(OUT_DIR, 'off_ingredients_identification.json');
const OUT_ADD = path.join(OUT_DIR, 'off_additives_names.json');
const MAX_OUT_BYTES = 3 * 1024 * 1024;

const args = new Set(process.argv.slice(2));
const userAgent = `FoodLabelScanner/${SCRIPT_VERSION} (BTech student project; taxonomy snapshot${process.env.OFF_CONTACT ? `; ${process.env.OFF_CONTACT}` : ''})`;

async function download(name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `${name}.json`);
  const metaFile = path.join(CACHE, `${name}.meta.json`);
  if (!args.has('--refresh') && fs.existsSync(file) && fs.existsSync(metaFile)) {
    return { file, ...JSON.parse(fs.readFileSync(metaFile, 'utf8')) };
  }
  const res = await fetch(SOURCES[name], { headers: { 'User-Agent': userAgent } });
  if (!res.ok) throw new Error(`${SOURCES[name]} answered ${res.status}. If it moved, see the Open Food Facts wiki "Global taxonomies".`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(file, buf);
  const meta = {
    url: SOURCES[name],
    retrieved: new Date().toISOString(),
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    bytes: buf.length,
    lastModified: res.headers.get('last-modified'),
  };
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  return { file, ...meta };
}

const load = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const trunc = (v, n = 400) => {
  const s = JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

function inspect(name, tax) {
  const ids = Object.keys(tax);
  const props = new Map();
  for (const id of ids) for (const k of Object.keys(tax[id] || {})) props.set(k, (props.get(k) || 0) + 1);
  console.log(`\n=== ${name}: ${ids.length} entries ===`);
  for (const id of ids.slice(0, 2)) console.log(`${id}: ${trunc(tax[id])}`);
  const sorted = [...props.entries()].sort((a, b) => b[1] - a[1]);
  console.log(`property names (${sorted.length}), with how many entries use each:`);
  console.log(sorted.map(([k, n]) => `  ${k}: ${n}`).join('\n'));
}

// English text of a taxonomy field ({ en: "..." } or { en: [...] }).
const enOf = (field) => {
  if (!field || typeof field !== 'object') return [];
  const v = field.en;
  if (Array.isArray(v)) return v.filter((x) => typeof x === 'string');
  return typeof v === 'string' ? [v] : [];
};

function ancestors(tax, id, seen = new Set()) {
  for (const p of (tax[id] && tax[id].parents) || []) {
    if (seen.has(p)) continue;
    seen.add(p);
    ancestors(tax, p, seen);
  }
  return [...seen];
}

function buildIngredients(tax, src) {
  const entries = {};
  const lookup = {};
  let skippedNoEnglish = 0;
  for (const id of Object.keys(tax)) {
    const e = tax[id] || {};
    const names = enOf(e.name);
    const synonyms = enOf(e.synonyms);
    if (!names.length && !synonyms.length) {
      skippedNoEnglish++;
      continue;
    }
    const name = names[0] || synonyms[0];
    entries[id] = { name, parents: ancestors(tax, id) };
    for (const s of new Set([...names, ...synonyms])) {
      const key = normName(s);
      if (!key || key.length < 3) continue;
      if (!lookup[key]) lookup[key] = id; // first id wins; collisions are rare and logged below
    }
  }
  // Drop ancestor ids that were not kept (no English), so every reference resolves.
  for (const id of Object.keys(entries)) entries[id].parents = entries[id].parents.filter((p) => entries[p]);
  return {
    _meta: {
      source: src.url,
      retrieved: src.retrieved,
      source_last_modified: src.lastModified,
      source_sha256: src.sha256,
      entries: Object.keys(entries).length,
      lookup_keys: Object.keys(lookup).length,
      skipped_without_english: skippedNoEnglish,
      licence: LICENCE,
      build_script: `tools/build_off_index.js v${SCRIPT_VERSION}`,
      purpose: 'Identification only. Status and colour never come from this file.',
      key_normaliser: 'normName() from server/classifier/classify.js',
    },
    entries,
    lookup,
  };
}

// "en:e501i" -> "501(i)", "en:e150d" -> "150d", "en:e621" -> "621"
function insFromId(id) {
  // INS letter suffixes run a-h (160a, 150d, 924a), so a trailing i or v is always a roman numeral: 501i -> 501(i), 160aiii -> 160a(iii).
  const m = /^en:e(\d{3,4})([a-h]?)(i{1,3}|iv|vi{0,3}|v)?$/.exec(id);
  if (!m) return null;
  const [, num, letter, roman] = m;
  return `${num}${letter || ''}${roman ? `(${roman})` : ''}`;
}

function buildAdditives(tax, src) {
  const byName = {};
  let mapped = 0;
  for (const id of Object.keys(tax)) {
    const ins = insFromId(id);
    if (!ins) continue;
    const e = tax[id] || {};
    let any = false;
    for (const raw of new Set([...enOf(e.name), ...enOf(e.synonyms)])) {
      // Names are printed as "E621 - Monosodium glutamate": keep the name part.
      const s = raw.replace(/^\s*E\s?\d{3,4}[a-z]?(?:\s?\(?[ivx]+\)?)?\s*[-–:]\s*/i, '');
      const key = normName(s);
      if (!key || key.length < 4 || /^e?\s?\d/.test(key)) continue; // codes are matched elsewhere
      if (!byName[key]) byName[key] = ins;
      any = true;
    }
    if (any) mapped++;
  }
  return {
    _meta: {
      source: src.url,
      retrieved: src.retrieved,
      source_last_modified: src.lastModified,
      source_sha256: src.sha256,
      additives_with_names: mapped,
      lookup_keys: Object.keys(byName).length,
      licence: LICENCE,
      build_script: `tools/build_off_index.js v${SCRIPT_VERSION}`,
      purpose: 'Finds the INS code for an additive printed by name only. Status always comes from the FSSAI datasets.',
      key_normaliser: 'normName() from server/classifier/classify.js',
    },
    byName,
  };
}

function verify(ing, add) {
  const ingredients = ['glucose syrup', 'maltodextrin', 'modified starch', 'hydrolysed groundnut protein', 'vegetable fat', 'carbonated water', 'invert sugar', 'soy protein isolate'];
  const additives = ['monosodium glutamate', 'ajinomoto', 'sodium benzoate', 'citric acid', 'tartrazine'];
  console.log('\n=== verification ===');
  for (const t of ingredients) {
    const id = ing.lookup[normName(t)];
    console.log(`${id ? 'HIT ' : 'MISS'}  ingredient  ${t}${id ? ` -> ${id} (${ing.entries[id].name}; parents: ${ing.entries[id].parents.slice(0, 3).join(', ') || 'none'})` : ''}`);
  }
  for (const t of additives) {
    const ins = add.byName[normName(t)];
    console.log(`${ins ? 'HIT ' : 'MISS'}  additive    ${t}${ins ? ` -> INS ${ins}` : ''}`);
  }
}

async function main() {
  const srcIng = await download('ingredients');
  const srcAdd = await download('additives');
  const ingTax = load(srcIng.file);
  const addTax = load(srcAdd.file);
  console.log(`ingredients.json: ${srcIng.bytes} bytes, sha256 ${srcIng.sha256}, retrieved ${srcIng.retrieved}`);
  console.log(`additives.json:   ${srcAdd.bytes} bytes, sha256 ${srcAdd.sha256}, retrieved ${srcAdd.retrieved}`);

  if (args.has('--inspect')) {
    inspect('ingredients', ingTax);
    inspect('additives', addTax);
    return;
  }

  const ing = buildIngredients(ingTax, srcIng);
  const add = buildAdditives(addTax, srcAdd);
  const ingJson = JSON.stringify(ing);
  const addJson = JSON.stringify(add);
  fs.writeFileSync(OUT_ING, ingJson + '\n');
  fs.writeFileSync(OUT_ADD, addJson + '\n');
  console.log(`\nwrote ${path.relative(process.cwd(), OUT_ING)}: ${ing._meta.entries} entries, ${ing._meta.lookup_keys} keys, ${(ingJson.length / 1024).toFixed(0)} KB`);
  console.log(`wrote ${path.relative(process.cwd(), OUT_ADD)}: ${add._meta.lookup_keys} names, ${(addJson.length / 1024).toFixed(0)} KB`);
  if (ingJson.length > MAX_OUT_BYTES) console.warn(`WARNING: identification index is over ${MAX_OUT_BYTES / 1024 / 1024} MB; consider trimming to packaged-food entries.`);
  verify(ing, add);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
