// Copies the tesseract.js worker, WebAssembly cores and English language data into public/tessdata,
// so OCR never fetches from a public CDN. Runs before `dev` and `build`; the output is not committed.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public', 'tessdata')
const coreOut = join(out, 'core')
mkdirSync(coreOut, { recursive: true })

const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`))

const copy = (from, to) => {
  if (!existsSync(from)) throw new Error(`OCR asset missing: ${from}`)
  copyFileSync(from, to)
}

// Worker script
copy(join(pkgDir('tesseract.js'), 'dist', 'worker.min.js'), join(out, 'worker.min.js'))

// Every WebAssembly build, so tesseract.js can pick the fastest one the phone supports
const core = pkgDir('tesseract.js-core')
const cores = readdirSync(core).filter((f) => f.endsWith('.wasm.js'))
for (const f of cores) copy(join(core, f), join(coreOut, f))

// English LSTM data (the default engine mode uses the best_int model)
copy(join(pkgDir('@tesseract.js-data/eng'), '4.0.0_best_int', 'eng.traineddata.gz'), join(out, 'eng.traineddata.gz'))

console.log(`[ocr-assets] copied worker, ${cores.length} cores and eng.traineddata.gz to public/tessdata`)
