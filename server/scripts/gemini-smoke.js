'use strict';
// Manual check against the REAL Gemini API. Not run in CI (needs a key and network).
//   npm --prefix server run gemini:smoke -- <photo.jpg> [ingredients|nutrition]
// Reads GEMINI_API_KEY, GEMINI_MODEL from the environment or the repo-root .env.
const fs = require('fs');
const path = require('path');
const { createReader } = require('../lib/gemini');
const { checkImage } = require('../lib/imageGuard');

const envFile = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

async function main() {
  const [photo, kind = 'ingredients'] = process.argv.slice(2);
  if (!photo) {
    console.error('Usage: npm --prefix server run gemini:smoke -- <photo.jpg> [ingredients|nutrition]');
    process.exit(2);
  }
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
    console.error('Set GEMINI_API_KEY and GEMINI_MODEL (see .env.example).');
    process.exit(2);
  }
  const buffer = fs.readFileSync(photo);
  const ext = path.extname(photo).toLowerCase();
  const mimetype = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const check = checkImage({ buffer, size: buffer.length, mimetype });
  if (!check.ok) {
    console.error(`Image rejected: ${check.error}`);
    process.exit(1);
  }
  const reader = createReader({ dailyCap: 5 });
  const started = Date.now();
  const data = await reader.read(kind, buffer, check.mime);
  console.log(`model=${process.env.GEMINI_MODEL} kind=${kind} ms=${Date.now() - started}`);
  console.log(JSON.stringify(data, null, 2));
}

main().catch((e) => {
  console.error(`Failed (${e.code || 'error'}): ${e.message}`);
  process.exit(1);
});
