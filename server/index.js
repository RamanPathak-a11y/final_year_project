'use strict';
// Express server: JSON API, and in production the built React client from client/dist.
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const { createEngine } = require('./lib/engine');
const analyzeRouter = require('./routes/analyze');
const metaRouter = require('./routes/meta');
const extractRouter = require('./routes/extract');
const authRouter = require('./routes/auth');
const scansRouter = require('./routes/scans');
const { createSessions } = require('./lib/auth/session');
const { createMemoryStore } = require('./lib/store/memoryStore');

// Local development: read the repo-root .env when started directly (tests and Render don't use it).
const envFile = path.join(__dirname, '..', '.env');
if (require.main === module && fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

const isProd = process.env.NODE_ENV === 'production';

function createApp(options = {}) {
  const engine = options.engine || createEngine(); // throws (fail fast) if a dataset is missing
  // Account store: given by the caller (MongoDB in production, memory in tests). null = accounts switched off.
  const store = options.store === undefined ? createMemoryStore() : options.store;
  const sessions = createSessions({ secret: options.sessionSecret || process.env.SESSION_SECRET, secure: isProd });
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render sits behind one proxy; needed for per-IP rate limits

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          // tesseract.js runs its worker from a blob and compiles WebAssembly
          scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'blob:'],
          workerSrc: ["'self'", 'blob:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'blob:', 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
        },
      },
    }),
  );

  // CORS only for the Vite dev server; in production the client is same-origin.
  if (!isProd) {
    const devOrigin = process.env.DEV_CLIENT_ORIGIN || 'http://localhost:5173';
    app.use('/api', cors({ origin: devOrigin }));
  }

  app.use('/api', express.json({ limit: '100kb' }));
  app.use('/api', cookieParser());

  // Cross-site request guard: a state-changing request from another origin is refused.
  // (The session cookie is SameSite=Lax as well.)
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    const origin = req.get('origin');
    if (!origin) return next();
    let host;
    try {
      host = new URL(origin).host;
    } catch {
      host = null;
    }
    const allowed = [req.get('host'), process.env.DEV_CLIENT_ORIGIN && new URL(process.env.DEV_CLIENT_ORIGIN).host, !isProd && 'localhost:5173', !isProd && '127.0.0.1:5173'];
    if (host && allowed.includes(host)) return next();
    return res.status(403).json({ ok: false, error: 'This request came from another site and was refused.' });
  });

  // Attach the signed-in user, if any.
  app.use('/api', async (req, _res, next) => {
    req.user = null;
    if (!store) return next();
    const id = sessions.read(req);
    if (!id) return next();
    try {
      req.user = await store.findById(id);
    } catch {
      req.user = null;
    }
    return next();
  });

  const analyzeLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: options.analyzeLimit || Number(process.env.ANALYZE_RATE_LIMIT) || 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many requests. Please wait a minute and try again.' },
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, status: 'up', dataVersion: engine.version }));
  app.use('/api/meta', metaRouter(engine, { accounts: Boolean(store) }));
  app.use('/api/analyze', analyzeLimiter, analyzeRouter(engine, { store }));
  if (store) {
    app.use('/api/auth', authRouter({ store, sessions, limit: options.authLimit }));
    app.use('/api/scans', scansRouter({ store }));
  } else {
    const off = (_req, res) => res.status(503).json({ ok: false, error: 'Accounts are not available right now. You can still scan without an account.' });
    app.get('/api/auth/me', (_req, res) => res.json({ ok: true, user: null }));
    app.use('/api/auth', off);
    app.use('/api/scans', off);
  }
  app.use('/api/extract', extractRouter(options.extract));

  app.use('/api', (_req, res) => res.status(404).json({ ok: false, error: 'Not found.' }));

  // Production: serve the built client and fall back to index.html for non-API routes.
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // Bad JSON and oversize bodies become readable 400/413 responses.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'Request is too large.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'Request body is not valid JSON.' });
    const status = err.status && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[server] unexpected error:', err.message);
    return res.status(status).json({ ok: false, error: status === 500 ? 'Something went wrong on the server.' : err.message });
  });

  return app;
}

// Picks the account store: MongoDB when MONGODB_URI is set; in development, memory; in production without it, none.
async function chooseStore() {
  if (process.env.MONGODB_URI) {
    const { createMongoStore } = require('./lib/store/mongoStore');
    try {
      const store = await createMongoStore(process.env.MONGODB_URI);
      console.log('[server] accounts: MongoDB connected');
      return store;
    } catch (err) {
      console.error('[server] accounts: could not connect to MongoDB (' + err.message + '); accounts are switched off');
      return null;
    }
  }
  if (isProd) {
    console.warn('[server] accounts: MONGODB_URI is not set; accounts are switched off');
    return null;
  }
  console.warn('[server] accounts: no MONGODB_URI, using an in-memory store (accounts vanish on restart)');
  return createMemoryStore();
}

if (require.main === module) {
  if (isProd && !process.env.SESSION_SECRET) {
    console.error('[server] SESSION_SECRET must be set in production.');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 5000;
  chooseStore().then((store) => {
    createApp({ store }).listen(port, () => console.log(`[server] listening on http://localhost:${port}`));
  });
}

module.exports = { createApp };
