'use strict';
// Saved scans for the signed-in user. Scans are saved by /api/analyze; here they are listed and deleted.
const express = require('express');

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ ok: false, error: 'Please sign in to see your scans.' });
  return next();
}

function scansRouter({ store }) {
  const router = express.Router();
  router.use(requireUser);

  router.get('/', async (req, res, next) => {
    try {
      const scans = await store.listScans(req.user.id, 50);
      res.json({ ok: true, scans });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const scan = await store.getScan(req.user.id, req.params.id);
      if (!scan) return res.status(404).json({ ok: false, error: 'Scan not found.' });
      return res.json({ ok: true, scan });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const gone = await store.deleteScan(req.user.id, req.params.id);
      if (!gone) return res.status(404).json({ ok: false, error: 'Scan not found.' });
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = scansRouter;
