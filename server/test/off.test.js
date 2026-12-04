'use strict';
// Open Food Facts fallback: identification only. It must never change a colour.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData, buildIndex, classify } = require('../classifier/classify');
const labels = require('../classifier/labels');

const data = loadData();
const idx = buildIndex(data);
const run = (input, d = data, i = idx) => classify(input, d, i);
const ing = (r, re) => r.ingredients.items.find((x) => re.test(x.text));

// Same data, but with the processing map marked approved (the shipped draft is not).
const approvedData = { ...data, offMap: { ...data.offMap, _meta: { ...data.offMap._meta, approved_by_owner: true } } };
const approvedIdx = buildIndex(approvedData);
// Same data without any Open Food Facts files.
const noOff = { ...data, off: null, offAdditives: null, offMap: null };
const noOffIdx = buildIndex(noOff);

const SYRUP_LABEL = {
  category: 'beverages',
  // Whey protein isolate, hydrolysed corn protein and carbonated water are not in ingredients.json.
  ingredientsText: 'Carbonated Water, Sugar, Whey Protein Isolate, Hydrolysed Corn Protein, Zzqx Powder',
  nutrition: { sodium_mg: 40, saturated_fat_g: 0.5, added_sugar_g: 9 },
};

test('the snapshot ships with source, checksum and licence', () => {
  for (const f of [data.off, data.offAdditives]) {
    assert.match(f._meta.source, /^https:\/\/static\.openfoodfacts\.org\//);
    assert.match(f._meta.source_sha256, /^[0-9a-f]{64}$/);
    assert.match(f._meta.licence, /Open Database Licence/);
  }
});

test('an ingredient missing from ingredients.json is identified via Open Food Facts', () => {
  const r = run(SYRUP_LABEL);
  const g = ing(r, /^whey protein isolate$/i);
  assert.equal(g.status, 'identified_off');
  assert.equal(g.offId, 'en:whey-protein-isolate');
  assert.equal(g.offName, 'whey protein isolate');
  assert.ok(g.offParents.includes('en:protein'));
  assert.equal(g.layerColor, undefined, 'identified items get no colour');
  assert.equal(g.tier, undefined);
});

test('ingredients.json still comes first', () => {
  const r = run(SYRUP_LABEL);
  assert.equal(ing(r, /^sugar$/i).status, 'verified');
  // Glucose syrup and maltodextrin are curated in ingredients.json, so they never fall through to Open Food Facts.
  const r2 = run({ category: 'default', ingredientsText: 'Glucose Syrup, Maltodextrin', nutrition: {} });
  assert.deepEqual(r2.ingredients.items.map((x) => x.status), ['verified', 'verified']);
});

test('an item found nowhere stays unclassified (no invented matches)', () => {
  const r = run(SYRUP_LABEL);
  assert.equal(ing(r, /zzqx/i).status, 'unclassified');
  assert.equal(r.ingredients.unclassified, 1);
});

test('the draft processing map is ignored until the owner approves it', () => {
  assert.equal(data.offMap._meta.approved_by_owner, false);
  assert.equal(idx.offMarkers.length, 0);
  const r = run(SYRUP_LABEL);
  assert.equal(ing(r, /^whey protein isolate$/i).processingMarker, undefined);
});

test('once approved, mapped items raise the processing badge (id or ancestor match)', () => {
  const r = run(SYRUP_LABEL, approvedData, approvedIdx);
  assert.equal(ing(r, /^whey protein isolate$/i).processingMarker, 'protein_isolate'); // direct id
  assert.equal(ing(r, /hydrolysed corn protein/i).processingMarker, 'protein_isolate'); // via ancestor en:hydrolysed-protein
  assert.ok(r.processing.markers.includes('protein_isolate'));
  const before = run(SYRUP_LABEL);
  assert.ok(!before.processing.markers.includes('protein_isolate'), 'only the approved map adds it');
});

test('an identified item that is not in the map adds no marker', () => {
  const r = run(SYRUP_LABEL, approvedData, approvedIdx);
  const w = ing(r, /carbonated water/i);
  assert.equal(w.status, 'identified_off');
  assert.equal(w.processingMarker, undefined);
});

test('colour is unchanged by Open Food Facts items, with or without the approved map', () => {
  const without = run(SYRUP_LABEL, noOff, noOffIdx);
  for (const [d, i] of [
    [data, idx],
    [approvedData, approvedIdx],
  ]) {
    const r = run(SYRUP_LABEL, d, i);
    assert.equal(r.overall, without.overall);
    assert.deepEqual(r.layers, without.layers);
    assert.deepEqual(r.reasons, without.reasons);
  }
});

test("every original test label keeps exactly the same colours and reasons", () => {
  for (const c of labels) {
    const a = run(c.input, approvedData, approvedIdx);
    const b = run(c.input, noOff, noOffIdx);
    assert.equal(a.overall, b.overall, c.id);
    assert.deepEqual(a.layers, b.layers, c.id);
    assert.deepEqual(a.reasons, b.reasons, c.id);
    assert.deepEqual(a.additives.items.map((e) => e.status), b.additives.items.map((e) => e.status), c.id);
  }
});

test("test A's expectations still hold exactly", () => {
  const A = labels.find((c) => c.id === 'A');
  for (const [d, i] of [
    [data, idx],
    [approvedData, approvedIdx],
  ]) {
    for (const [desc, ok] of A.expect(run(A.input, d, i))) assert.ok(ok, desc);
  }
});

test('an additive printed by name gets its INS code from Open Food Facts and its status from FSSAI data', () => {
  const r = run({ category: 'snacks_savory', ingredientsText: 'Potato, Edible Vegetable Oil, Salt, Monosodium Glutamate', nutrition: {} });
  const msg = r.additives.items.find((e) => /monosodium glutamate/i.test(e.label));
  assert.ok(msg, 'treated as an additive');
  assert.equal(msg.code, '621');
  assert.equal(msg.codeVia, 'open_food_facts');
  assert.ok(msg.status, 'has an FSSAI-data status');
  // A name Open Food Facts doesn't know stays as it was.
  const r2 = run({ category: 'snacks_savory', ingredientsText: 'Potato, Ajinomoto', nutrition: {} });
  assert.equal(r2.additives.items.length, 0);
});

test('every map entry points at an existing snapshot id and an existing marker category', () => {
  const markers = new Set(data.markers.marker_categories.map((m) => m.marker_category));
  for (const e of data.offMap.entries) {
    assert.ok(data.off.entries[e.off_id], `${e.off_id} is in the snapshot`);
    assert.ok(markers.has(e.marker), `${e.marker} exists in processing_markers.json`);
    assert.ok(e.rationale && e.rationale.length > 10, `${e.off_id} has a rationale`);
  }
});

test('the engine still runs without the Open Food Facts files', () => {
  const r = run(SYRUP_LABEL, noOff, noOffIdx);
  assert.equal(ing(r, /^whey protein isolate$/i).status, 'unclassified');
});
