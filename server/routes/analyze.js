'use strict';
const express = require('express');
const { validateAnalyze } = require('../validate');

// POST /api/analyze: runs the classifier on reviewed text. The engine result is returned unchanged.
function analyzeRouter(engine) {
  const router = express.Router();
  const categories = Object.keys(engine.data.thresholds.categories);

  router.post('/', (req, res) => {
    const v = validateAnalyze(req.body, categories);
    if (!v.ok) {
      return res.status(400).json({ ok: false, error: 'Some of the values could not be used.', details: v.errors });
    }
    const result = engine.classify(v.input);
    return res.json({
      ok: true,
      result,
      meta: { dataVersion: engine.version, category: v.input.category, notes: v.notes },
    });
  });

  return router;
}

module.exports = analyzeRouter;
