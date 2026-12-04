'use strict';
// Express server: JSON API, and in production the built React client from client/dist.
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { createEngine } = require('./lib/engine');
const analyzeRouter = require('./routes/analyze');
const metaRouter = require('./routes/meta');
const extractRouter = require('./routes/extract');

// Local development: read the repo-root .env when started directly (tests and Render don't use it).
const envFile = path.join(__dirname, '..', '.env');
if (require.main === module && fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

const isProd = process.env.NODE_ENV === 'production';

function createApp(options = {}) {
  const engine = options.engine || createEngine(); // throws (fail fast) if a dataset is missing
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

  const analyzeLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: options.analyzeLimit || Number(process.env.ANALYZE_RATE_LIMIT) || 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many requests. Please wait a minute and try again.' },
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, status: 'up', dataVersion: engine.version }));
  app.use('/api/meta', metaRouter(engine));
  app.use('/api/analyze', analyzeLimiter, analyzeRouter(engine));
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

if (require.main === module) {
  const port = Number(process.env.PORT) || 5000;
  createApp().listen(port, () => console.log(`[server] listening on http://localhost:${port}`));
}

module.exports = { createApp };
