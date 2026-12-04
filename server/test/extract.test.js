'use strict';
// /api/extract with a MOCKED Gemini client: CI has no key and no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../index');
const { createReader, createDailyCap, validateIngredients, validateNutrition } = require('../lib/gemini');
const { sniff, MAX_BYTES } = require('../lib/imageGuard');

// Minimal valid file signatures, padded.
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]);
const NOT_IMAGE = Buffer.from('#!/bin/sh\necho this is not an image, honest\n'.repeat(5));

const ING = { ingredientsText: 'Refined Wheat Flour (Maida), Palm Oil, [unclear] Salt', unclearCount: 1, language: 'English', notes: '' };
const NUT = {
  basis: 'per_100g',
  servingSize: '70 g',
  values: { energy_kcal: 384, total_fat_g: 12.5, saturated_fat_g: 8.2, trans_fat_g: 0.1, carbohydrate_g: 58.6, total_sugar_g: 1.8, added_sugar_g: 1.1, protein_g: 8.4, sodium_mg: 1000, salt_g: null },
};

function appWith(generate, opts = {}) {
  const logs = [];
  const reader = createReader({ generate, model: 'test-model', timeoutMs: opts.timeoutMs || 500, dailyCap: opts.dailyCap || 100 });
  const app = createApp({ extract: { reader, limit: opts.limit, log: (e) => logs.push(e) } });
  return { app, logs };
}

const send = (app, kind, buf, mime = 'image/jpeg', name = 'label.jpg') =>
  request(app).post('/api/extract').field('kind', kind).attach('image', buf, { filename: name, contentType: mime });

test('valid ingredients response is returned, schema-cleaned', async () => {
  let seen;
  const { app, logs } = appWith(async (req) => {
    seen = req;
    return { text: JSON.stringify({ ...ING, extra: 'drop me' }) };
  });
  const res = await send(app, 'ingredients', JPEG).expect(200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.data.ingredientsText, ING.ingredientsText);
  assert.equal(res.body.data.extra, undefined, 'unexpected fields are stripped');
  // request shape: image inline, structured JSON output, transcription-only prompt
  assert.equal(seen.model, 'test-model');
  assert.equal(seen.config.responseMimeType, 'application/json');
  assert.ok(seen.config.responseJsonSchema.required.includes('ingredientsText'));
  assert.equal(seen.contents[0].parts[0].inlineData.mimeType, 'image/jpeg');
  assert.match(seen.contents[0].parts[1].text, /transcription tool/i);
  assert.doesNotMatch(seen.contents[0].parts[1].text, /is (it|this) (healthy|safe)\?/i);
  // logs carry no image bytes or text
  assert.deepEqual(Object.keys(logs[0]).sort(), ['kind', 'ms', 'ok', 'size']);
});

test('valid nutrition response is returned', async () => {
  const { app } = appWith(async () => ({ text: JSON.stringify(NUT) }));
  const res = await send(app, 'nutrition', PNG, 'image/png', 'n.png').expect(200);
  assert.equal(res.body.data.basis, 'per_100g');
  assert.equal(res.body.data.values.sodium_mg, 1000);
  assert.equal(res.body.data.values.salt_g, null);
});

test('malformed responses are rejected with a friendly message', async () => {
  for (const text of ['not json at all', '{"ingredientsText": 42}', '', '[]']) {
    const { app } = appWith(async () => ({ text }));
    const res = await send(app, 'ingredients', JPEG).expect(502);
    assert.equal(res.body.ok, false);
    assert.match(res.body.error, /type the text/);
  }
});

test('[unclear] markers are kept and counted, never guessed', () => {
  const v = validateIngredients({ ingredientsText: 'Salt, [unclear], Sugar, [UNCLEAR] Oil', unclearCount: 0, language: 'English', notes: '' });
  assert.match(v.ingredientsText, /\[unclear\]/);
  assert.equal(v.unclearCount, 2);
});

test('nutrition values outside sane ranges become null, not clamped guesses', () => {
  const v = validateNutrition({ basis: 'weird', servingSize: 7, values: { ...NUT.values, energy_kcal: 99999, sodium_mg: -4, protein_g: 'lots' } });
  assert.equal(v.basis, 'unknown');
  assert.equal(v.servingSize, null);
  assert.equal(v.values.energy_kcal, null);
  assert.equal(v.values.sodium_mg, null);
  assert.equal(v.values.protein_g, null);
  assert.equal(v.values.saturated_fat_g, 8.2);
  assert.deepEqual(v.dropped.sort(), ['energy_kcal', 'protein_g', 'sodium_mg']);
});

test('oversize image is rejected (413)', async () => {
  const { app } = appWith(async () => ({ text: JSON.stringify(ING) }));
  const big = Buffer.concat([JPEG, Buffer.alloc(MAX_BYTES + 10)]);
  await send(app, 'ingredients', big).expect(413);
});

test('wrong magic bytes are rejected even with an image content type (415)', async () => {
  let called = false;
  const { app } = appWith(async () => {
    called = true;
    return { text: '{}' };
  });
  await send(app, 'ingredients', NOT_IMAGE, 'image/jpeg').expect(415);
  await send(app, 'ingredients', PNG, 'image/jpeg').expect(415); // header says jpeg, bytes say png
  await send(app, 'ingredients', JPEG, 'application/pdf', 'x.pdf').expect(415);
  assert.equal(called, false, 'Gemini is never called for a bad file');
  assert.equal(sniff(NOT_IMAGE), null);
});

test('missing image or bad kind is a 400', async () => {
  const { app } = appWith(async () => ({ text: JSON.stringify(ING) }));
  await request(app).post('/api/extract').field('kind', 'ingredients').expect(400);
  await send(app, 'recipes', JPEG).expect(400);
});

test('daily cap returns 429 with the friendly message', async () => {
  const { app } = appWith(async () => ({ text: JSON.stringify(ING) }), { dailyCap: 1 });
  await send(app, 'ingredients', JPEG).expect(200);
  const res = await send(app, 'ingredients', JPEG).expect(429);
  assert.equal(res.body.code, 'cap');
  assert.match(res.body.error, /type the text/);
});

test('daily cap resets on a new UTC day', () => {
  let now = new Date('2026-12-04T23:59:00Z');
  const cap = createDailyCap(1, () => now);
  assert.equal(cap.take(), true);
  assert.equal(cap.take(), false);
  now = new Date('2026-12-05T00:01:00Z');
  assert.equal(cap.take(), true);
});

test('timeout returns 504 and is not retried', async () => {
  let calls = 0;
  const { app } = appWith(
    () => {
      calls++;
      return new Promise(() => {}); // never resolves
    },
    { timeoutMs: 50 },
  );
  const res = await send(app, 'ingredients', JPEG).expect(504);
  assert.equal(res.body.code, 'timeout');
  assert.equal(calls, 1);
});

test('an API error is retried once, then reported', async () => {
  let calls = 0;
  const { app } = appWith(async () => {
    calls++;
    const e = new Error('boom');
    e.status = 500;
    throw e;
  });
  await send(app, 'ingredients', JPEG).expect(502);
  assert.equal(calls, 2);
});

test('a transient failure followed by success returns the read', async () => {
  let calls = 0;
  const { app } = appWith(async () => {
    calls++;
    if (calls === 1) throw new Error('flaky');
    return { text: JSON.stringify(ING) };
  });
  await send(app, 'ingredients', JPEG).expect(200);
  assert.equal(calls, 2);
});

test('without a key the route answers 503 and the UI keeps working', async () => {
  const reader = createReader({ generate: null, model: null });
  const app = createApp({ extract: { reader, log: () => {} } });
  const res = await send(app, 'ingredients', JPEG).expect(503);
  assert.equal(res.body.code, 'disabled');
});

test('/api/extract is rate limited more strictly than /api/analyze', async () => {
  const { app } = appWith(async () => ({ text: JSON.stringify(ING) }), { limit: 2 });
  await send(app, 'ingredients', JPEG).expect(200);
  await send(app, 'ingredients', JPEG).expect(200);
  await send(app, 'ingredients', JPEG).expect(429);
});
