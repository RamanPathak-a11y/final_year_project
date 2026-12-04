'use strict';
// POST /api/extract: Gemini fallback reader for ONE photo the user agreed to send.
// The image stays in memory only: never written to disk, never logged, never stored.
const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { checkImage, MAX_BYTES } = require('../lib/imageGuard');
const { createReader } = require('../lib/gemini');

const FRIENDLY = "Couldn't read this photo. Please type the text instead.";

function extractRouter(options = {}) {
  const router = express.Router();
  const reader = options.reader || createReader(options.readerOptions);
  const log = options.log || ((entry) => console.log('[extract]', JSON.stringify(entry)));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1, fields: 4, fieldSize: 1024, parts: 6 },
  });

  const limiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: options.limit || Number(process.env.EXTRACT_RATE_LIMIT) || 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, error: 'Too many photo reads. Please wait a few minutes, or type the text.' },
  });

  router.post('/', limiter, (req, res) => {
    upload.single('image')(req, res, async (err) => {
      if (err) {
        const tooBig = err.code === 'LIMIT_FILE_SIZE';
        return res.status(tooBig ? 413 : 400).json({ ok: false, error: tooBig ? 'The photo is too large. Please try a smaller photo.' : 'The upload could not be read.' });
      }
      const kind = req.body && req.body.kind;
      if (kind !== 'ingredients' && kind !== 'nutrition') {
        return res.status(400).json({ ok: false, error: 'kind must be "ingredients" or "nutrition".' });
      }
      const check = checkImage(req.file);
      if (!check.ok) return res.status(check.status).json({ ok: false, error: check.error });

      const started = Date.now();
      const size = req.file.size;
      try {
        const data = await reader.read(kind, req.file.buffer, check.mime);
        log({ kind, size, ms: Date.now() - started, ok: true });
        return res.json({ ok: true, kind, data });
      } catch (e) {
        const code = e.code || 'api';
        log({ kind, size, ms: Date.now() - started, ok: false, code });
        const status = code === 'cap' ? 429 : code === 'disabled' ? 503 : code === 'timeout' ? 504 : 502;
        return res.status(status).json({ ok: false, error: FRIENDLY, code });
      } finally {
        req.file.buffer = null; // drop the image as soon as we are done
      }
    });
  });

  return router;
}

module.exports = extractRouter;
