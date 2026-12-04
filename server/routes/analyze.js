'use strict';
const express = require('express');
const { validateAnalyze } = require('../validate');

// POST /api/analyze: runs the classifier on reviewed text. The engine result is returned unchanged.
// For a signed-in user the scan is saved to their history: the text, the numbers and the verdict, never a photo.
function analyzeRouter(engine, { store } = {}) {
  const router = express.Router();
  const categories = Object.keys(engine.data.thresholds.categories);

  router.post('/', async (req, res) => {
    const v = validateAnalyze(req.body, categories);
    if (!v.ok) {
      return res.status(400).json({ ok: false, error: 'Some of the values could not be used.', details: v.errors });
    }
    const result = engine.classify(v.input);
    const meta = { dataVersion: engine.version, category: v.input.category, notes: v.notes, savedScanId: null };

    if (store && req.user) {
      try {
        const saved = await store.addScan(req.user.id, {
          category: v.input.category,
          ingredientsText: v.input.ingredientsText,
          nutrition: v.input.nutrition,
          overall: result.overall,
          layers: result.layers,
          reasons: result.reasons,
          dataVersion: engine.version,
        });
        meta.savedScanId = saved.id;
      } catch (err) {
        console.error('[analyze] could not save scan:', err.message); // the verdict is still returned
      }
    }

    return res.json({ ok: true, result, meta });
  });

  return router;
}

module.exports = analyzeRouter;
