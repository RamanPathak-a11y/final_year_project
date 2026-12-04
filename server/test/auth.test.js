'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../index');
const { createMemoryStore } = require('../lib/store/memoryStore');
const { hashPassword, verifyPassword } = require('../lib/auth/password');
const labels = require('../classifier/labels');

const A = labels.find((c) => c.id === 'A').input;
const newApp = (opts = {}) => createApp({ store: createMemoryStore(), sessionSecret: 'test-secret', ...opts });
const REG = { name: 'Asha', email: 'Asha@Example.com', password: 'cabbage123', acceptTerms: true };

test('passwords are hashed with scrypt and verified', async () => {
  const h = await hashPassword('cabbage123');
  assert.match(h, /^scrypt\$/);
  assert.equal(h.includes('cabbage123'), false);
  assert.equal(await verifyPassword('cabbage123', h), true);
  assert.equal(await verifyPassword('wrong-pass', h), false);
  assert.notEqual(await hashPassword('cabbage123'), h, 'salted');
});

test('register signs the user in with an httpOnly cookie', async () => {
  const agent = request.agent(newApp());
  const res = await agent.post('/api/auth/register').send(REG).expect(201);
  assert.equal(res.body.user.email, 'asha@example.com', 'email is lower-cased');
  assert.equal(res.body.user.passwordHash, undefined, 'hash never leaves the server');
  const cookie = res.headers['set-cookie'].join(';');
  assert.match(cookie, /fls_session=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.name, 'Asha');
});

test('register validates every field with a message per field', async () => {
  const res = await request(newApp()).post('/api/auth/register').send({ name: '', email: 'ui@example', password: 'short', acceptTerms: false }).expect(400);
  assert.deepEqual(Object.keys(res.body.fields).sort(), ['acceptTerms', 'email', 'name', 'password']);
  assert.match(res.body.fields.email, /valid email/);
});

test('duplicate email is refused with 409', async () => {
  const app = newApp();
  await request(app).post('/api/auth/register').send(REG).expect(201);
  const res = await request(app).post('/api/auth/register').send({ ...REG, email: 'asha@example.com' }).expect(409);
  assert.ok(res.body.fields.email);
});

test('login works, and a wrong password or unknown email gets the same message', async () => {
  const app = newApp();
  await request(app).post('/api/auth/register').send(REG).expect(201);
  const ok = await request(app).post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'cabbage123' }).expect(200);
  assert.match(ok.headers['set-cookie'].join(';'), /fls_session=/);
  const bad = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'nope-nope' }).expect(401);
  const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'cabbage123' }).expect(401);
  assert.equal(bad.body.error, unknown.body.error);
});

test('logout ends the session', async () => {
  const agent = request.agent(newApp());
  await agent.post('/api/auth/register').send(REG).expect(201);
  await agent.post('/api/auth/logout').expect(200);
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.user, null);
});

test('a forged or foreign token is ignored', async () => {
  const app = newApp();
  const other = request.agent(createApp({ store: createMemoryStore(), sessionSecret: 'another-secret' }));
  await other.post('/api/auth/register').send(REG).expect(201);
  const me = await request(app).get('/api/auth/me').set('Cookie', 'fls_session=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.').expect(200);
  assert.equal(me.body.user, null);
});

test('signed-in scans are saved (text and verdict only) and listed; anonymous scans are not', async () => {
  const app = newApp();
  await request(app).post('/api/analyze').send(A).expect(200).then((r) => assert.equal(r.body.meta.savedScanId, null));
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send(REG).expect(201);
  const res = await agent.post('/api/analyze').send(A).expect(200);
  assert.ok(res.body.meta.savedScanId);
  const list = await agent.get('/api/scans').expect(200);
  assert.equal(list.body.scans.length, 1);
  const s = list.body.scans[0];
  assert.equal(s.overall, 'red');
  assert.equal(s.category, 'instant_noodles_pasta');
  assert.deepEqual(Object.keys(s).sort(), ['category', 'createdAt', 'dataVersion', 'id', 'ingredientsText', 'layers', 'nutrition', 'overall', 'reasons']);
});

test('users only see and delete their own scans', async () => {
  const app = newApp();
  const a = request.agent(app);
  const b = request.agent(app);
  await a.post('/api/auth/register').send(REG).expect(201);
  await b.post('/api/auth/register').send({ ...REG, email: 'ravi@example.com', name: 'Ravi' }).expect(201);
  const id = (await a.post('/api/analyze').send(A)).body.meta.savedScanId;
  assert.equal((await b.get('/api/scans')).body.scans.length, 0);
  await b.get(`/api/scans/${id}`).expect(404);
  await b.delete(`/api/scans/${id}`).expect(404);
  await a.get(`/api/scans/${id}`).expect(200);
  await a.delete(`/api/scans/${id}`).expect(200);
  assert.equal((await a.get('/api/scans')).body.scans.length, 0);
});

test('history needs a session', async () => {
  await request(newApp()).get('/api/scans').expect(401);
});

test('a state-changing request from another site is refused', async () => {
  await request(newApp()).post('/api/auth/login').set('Origin', 'https://evil.example').send({ email: 'a@b.co', password: 'x' }).expect(403);
});

test('auth routes are rate limited', async () => {
  const app = newApp({ authLimit: 2 });
  await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'xxxxxxxx' }).expect(401);
  await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'xxxxxxxx' }).expect(401);
  await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'xxxxxxxx' }).expect(429);
});

test('with accounts switched off, scanning still works and auth answers 503', async () => {
  const app = createApp({ store: null });
  await request(app).post('/api/analyze').send(A).expect(200);
  await request(app).post('/api/auth/register').send(REG).expect(503);
  assert.equal((await request(app).get('/api/auth/me').expect(200)).body.user, null);
  assert.equal((await request(app).get('/api/meta')).body.accounts.enabled, false);
});
