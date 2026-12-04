// tesseract.js wrapper: preprocessing on a canvas, OCR in a web worker, confidence scoring.
// All assets are self-hosted under /tessdata (see scripts/copy-ocr-assets.mjs); nothing is fetched from a CDN.
import { createWorker } from 'tesseract.js'
import { PREPROCESS } from '../config/ocrThresholds.js'
import { scoreRead } from './confidence.js'

const BASE = `${import.meta.env.BASE_URL || '/'}tessdata`.replace(/\/{2,}/g, '/')

let workerPromise = null
let progressListener = null

function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
      workerPath: `${BASE}/worker.min.js`,
      corePath: `${BASE}/core`,
      langPath: BASE,
      gzip: true,
      workerBlobURL: false,
      logger: (m) => {
        if (progressListener && m.status === 'recognizing text') progressListener(m.progress)
      },
    }).catch((err) => {
      workerPromise = null
      throw err
    })
  }
  return workerPromise
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This file could not be opened as an image.'))
    }
    img.src = url
  })
}

// Downscale, greyscale, contrast boost and optional threshold, in one tunable place.
// Returns the processed canvas and a downscaled colour JPEG (what would be sent to Gemini, with consent).
export async function preprocess(file, opts = PREPROCESS) {
  const img = await loadImage(file)
  const scale = Math.min(1, opts.maxLongSide / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))

  const colour = document.createElement('canvas')
  colour.width = w
  colour.height = h
  colour.getContext('2d').drawImage(img, 0, 0, w, h)
  const uploadBlob = await new Promise((resolve) => colour.toBlob(resolve, 'image/jpeg', opts.jpegQuality))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(colour, 0, 0)
  const data = ctx.getImageData(0, 0, w, h)
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    let g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
    g = (g - 128) * opts.contrast + 128
    if (opts.threshold !== null && opts.threshold !== undefined) g = g >= opts.threshold ? 255 : 0
    g = Math.max(0, Math.min(255, g))
    px[i] = px[i + 1] = px[i + 2] = g
  }
  ctx.putImageData(data, 0, 0)
  return { canvas, uploadBlob }
}

function wordsFrom(data) {
  const words = []
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        for (const word of line.words || []) words.push({ text: word.text, confidence: word.confidence })
      }
    }
  }
  return words
}

// One worker serves both cards; reads are queued so progress reports stay with the right card.
let queue = Promise.resolve()

// Reads one photo. onProgress gets 0..1. An unreadable photo gives level 'low', not an exception.
export function readPhoto(file, kind, onProgress) {
  const run = queue.then(() => readNow(file, kind, onProgress))
  queue = run.catch(() => {})
  return run
}

async function readNow(file, kind, onProgress) {
  const { canvas, uploadBlob } = await preprocess(file)
  const worker = await getWorker()
  progressListener = onProgress || null
  try {
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true })
    const text = (data.text || '').trim()
    const words = wordsFrom(data)
    return { text, confidence: scoreRead(kind, text, words), uploadBlob }
  } finally {
    progressListener = null
  }
}
