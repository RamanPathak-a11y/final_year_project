'use strict';
const { loadData, buildIndex, classify } = require('./classify');
const cases = require('./labels');
const data = loadData(); const idx = buildIndex(data);
let pass = 0, fail = 0; const lines = [];
const P = (s) => { lines.push(s); console.log(s); };
for (const c of cases) {
  const r = classify(c.input, data, idx);
  P('='.repeat(78)); P(`${c.id}. ${c.title}  [${c.source}]`); P(`OVERALL: ${r.overall.toUpperCase()}   nutrition=${r.layers.nutrition} additives=${r.layers.additives} ingredients=${r.layers.ingredients}   processing=${r.processing.level} (${r.processing.count} markers)`);
  for (const x of r.reasons) P(`  - [${x.layer}/${x.color}] ${x.text}`);
  P('  Nutrition: ' + r.nutrition.rows.map((n) => `${n.nutrient} ${n.value || '?'} ${n.verdict}`).join(' | '));
  P('  Additives:'); for (const e of r.additives.items) P(`    ${(e.code || '-').toString().padEnd(8)} ${(e.name || e.label).slice(0, 34).padEnd(34)} ${e.status}${e.limits ? '  ' + e.limits[0] : ''}`);
  P('  Ingredients: ' + r.ingredients.items.map((i) => `${i.text}${i.matched ? '=' + i.tier : '=?'}`).join(', '));
  P(`  Confidence: ${r.confidence.level} (thresholds verified: ${r.confidence.thresholdsVerified}, unverified additives: ${r.confidence.unverifiedAdditives}, unclassified ingredients: ${r.confidence.unclassifiedIngredients})`);
  for (const [d, ok] of c.expect(r)) { ok ? pass++ : fail++; P(`  ${ok ? 'PASS' : 'FAIL'}  ${d}`); }
}
P('='.repeat(78)); P(`Checks passed: ${pass}   failed: ${fail}`);
require('fs').writeFileSync(__dirname + '/test_report.txt', lines.join('\n'));
process.exitCode = fail ? 1 : 0;
