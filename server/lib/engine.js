'use strict';
// Loads the datasets and builds the classifier index ONCE, at startup.
// Fails fast (throws) if any expected dataset file is missing or unreadable.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadData, buildIndex, classify } = require('../classifier/classify');

const REQUIRED_FILES = [
  'additives.json',
  'ins_identification.json',
  'ingredients.json',
  'nutrient_thresholds.json',
  'processing_markers.json',
  'prohibited_substances.json',
  'fssai_notes.json',
  'fssai_category_rules.json',
  'fssai_annexure1_reference.json',
];

function datasetDir() {
  return process.env.DATA_DIR || path.join(__dirname, '..', 'classifier', 'datasets');
}

function checkFiles(dir) {
  const missing = REQUIRED_FILES.filter((f) => !fs.existsSync(path.join(dir, f)));
  if (missing.length) {
    throw new Error(`Dataset files missing in ${dir}: ${missing.join(', ')}`);
  }
}

// Short, stable fingerprint of the dataset files, so a result can name the data it came from.
function dataFingerprint(dir) {
  const h = crypto.createHash('sha256');
  for (const f of [...REQUIRED_FILES].sort()) h.update(fs.readFileSync(path.join(dir, f)));
  return h.digest('hex').slice(0, 12);
}

function createEngine() {
  const dir = datasetDir();
  checkFiles(dir);
  const data = loadData(dir);
  const idx = buildIndex(data);
  const fingerprint = dataFingerprint(dir);
  const t = data.thresholds._meta || {};
  const version = `${t.version || 'unknown'} (${t.last_updated || 'undated'}) #${fingerprint}`;
  return {
    data,
    idx,
    version,
    classify: (input) => classify(input, data, idx),
  };
}

module.exports = { createEngine, REQUIRED_FILES };
