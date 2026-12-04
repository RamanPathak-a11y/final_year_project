'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../index');
const labels = require('../classifier/labels');

const A = labels.find((c) => c.id === 'A').input;
const app = createApp();

test('GET /api/health is up', async () => {
  const res = await request(app).get('/api/health').expect(200);
  assert.equal(res.body.ok, true);
});

test('POST /api/analyze with test A (noodles) gives the expected verdict', async () => {
  const res = await request(app).post('/api/analyze').send(A).expect(200);
  const r = res.body.result;
  assert.equal(res.body.ok, true);
  assert.equal(r.overall, 'red');
  assert.equal(r.layers.nutrition, 'red');
  const palm = r.ingredients.items.find((i) => /palm oil/i.test(i.matched || ''));
  assert.ok(palm && palm.top3 && palm.layerColor === 'red', 'palm oil is a top-3 red ingredient');
  assert.equal(r.additives.items.filter((e) => e.status === 'unrecognized').length, 2);
  assert.match(res.body.meta.dataVersion, /#[0-9a-f]{12}$/);
});

test('API result equals a direct engine call (result passed through unchanged)', async () => {
  const { loadData, buildIndex, classify } = require('../classifier/classify');
  const data = loadData();
  const direct = classify(A, data, buildIndex(data));
  const res = await request(app).post('/api/analyze').send(A).expect(200);
  assert.deepEqual(res.body.result, JSON.parse(JSON.stringify(direct)));
});

test('unknown category falls back to default with a note', async () => {
  const res = await request(app).post('/api/analyze').send({ category: 'spaceship', ingredientsText: 'Almonds' }).expect(200);
  assert.equal(res.body.meta.category, 'default');
  assert.equal(res.body.meta.notes.length, 1);
});

test('empty nutrition is accepted', async () => {
  const res = await request(app).post('/api/analyze').send({ category: 'snacks_savory', ingredientsText: 'Salt', nutrition: {} }).expect(200);
  assert.equal(res.body.ok, true);
});

test('unknown fields are ignored', async () => {
  const res = await request(app).post('/api/analyze').send({ ...A, hack: 'x', nutrition: { ...A.nutrition, vitamin_z: 4 } }).expect(200);
  assert.equal(res.body.result.overall, 'red');
});

test('bad input returns a readable 400', async () => {
  const cases = [
    { ingredientsText: 42 },
    { ingredientsText: 'x'.repeat(5001) },
    { nutrition: { sodium_mg: -5 } },
    { nutrition: { sodium_mg: 'lots' } },
    { nutrition: { energy_kcal: 5000 } },
    { nutrition: { saturated_fat_g: 20, total_fat_g: 10 } },
    { nutrition: [1, 2] },
    { fssaiCategory: 'drop table' },
    { componentCategories: 'oops' },
  ];
  for (const body of cases) {
    const res = await request(app).post('/api/analyze').send(body).expect(400);
    assert.equal(res.body.ok, false);
    assert.ok(Array.isArray(res.body.details) && res.body.details.length > 0, JSON.stringify(body).slice(0, 60));
  }
});

test('malformed JSON returns 400, oversize body returns 413', async () => {
  await request(app).post('/api/analyze').set('Content-Type', 'application/json').send('{"a":').expect(400);
  const big = JSON.stringify({ ingredientsText: 'a'.repeat(120 * 1024) });
  await request(app).post('/api/analyze').set('Content-Type', 'application/json').send(big).expect(413);
});

test('GET /api/meta gives categories and reference values read from the dataset', async () => {
  const res = await request(app).get('/api/meta').expect(200);
  const t = require('../classifier/datasets/nutrient_thresholds.json');
  assert.deepEqual(res.body.categories, Object.keys(t.categories));
  assert.equal(res.body.thresholdsVerified, false);
  const ref = res.body.nutritionReference;
  assert.equal(ref.dailyReference.values.sodium_mg, t._meta.fssai_rda_reference_confirmed.sodium_mg);
  assert.equal(ref.categories.instant_noodles_pasta.sodium_high.value, t.categories.instant_noodles_pasta.sodium_high_mg_per_100g);
  assert.equal(ref.categories.beverages.sodium_high.basis, 'per 100 ml');
  assert.equal(ref.categories.instant_noodles_pasta.verify_needed, true);
  assert.ok(ref.icmrNin2024.statements.some((s) => s.topic === 'added sugar'));
  assert.ok(res.body.datasets.additives > 0 && res.body.datasets.additiveLimitRows > 0);
});

test('unknown API route gives JSON 404', async () => {
  const res = await request(app).get('/api/nope').expect(404);
  assert.equal(res.body.ok, false);
});

test('/api/analyze is rate limited', async () => {
  const limited = createApp({ analyzeLimit: 2 });
  await request(limited).post('/api/analyze').send({ ingredientsText: 'Salt' }).expect(200);
  await request(limited).post('/api/analyze').send({ ingredientsText: 'Salt' }).expect(200);
  const res = await request(limited).post('/api/analyze').send({ ingredientsText: 'Salt' }).expect(429);
  assert.equal(res.body.ok, false);
});
