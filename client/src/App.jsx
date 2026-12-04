import { useCallback, useEffect, useRef, useState } from 'react'
import PhotoCard from './components/PhotoCard.jsx'
import ConsentDialog from './components/ConsentDialog.jsx'
import ReviewForm from './components/ReviewForm.jsx'
import VerdictBanner from './components/VerdictBanner.jsx'
import NutritionSection from './components/NutritionSection.jsx'
import AdditivesSection from './components/AdditivesSection.jsx'
import IngredientsSection from './components/IngredientsSection.jsx'
import ConfidenceNote from './components/ConfidenceNote.jsx'
import { analyze, getMeta } from './lib/api.js'
import { readPhoto } from './lib/ocr.js'
import { extractWithGemini, GEMINI_FAILED_MESSAGE } from './lib/extractWithGemini.js'
import { geminiIngredientsToText, geminiNutritionToText } from './lib/geminiText.js'
import { normalizeIngredients } from './lib/normalizeIngredients.js'
import { parseNutritionText, toEngineNutrition } from './lib/parseNutrition.js'
import { POST_ANALYSIS } from './config/ocrThresholds.js'
import './App.css'

const emptyCard = () => ({
  file: null,
  previewUrl: null,
  status: 'idle',
  progress: 0,
  text: '',
  source: null,
  edited: false,
  confidence: null,
  uploadBlob: null,
  error: null,
})

const KIND_LABEL = { nutrition: 'nutrition table', ingredients: 'ingredient list' }

function buildReview(cards, prev) {
  const parsed = parseNutritionText(cards.nutrition.text)
  const servingNum = parsed.servingSize ? Number(parsed.servingSize.replace(/[^\d.]/g, '')) : null
  return {
    category: prev ? prev.category : 'default',
    componentCategories: prev ? prev.componentCategories : [],
    ingredientsText: normalizeIngredients(cards.ingredients.text),
    values: parsed.values,
    basis: parsed.basis === 'unknown' && !cards.nutrition.text.trim() ? 'per_100g' : parsed.basis,
    servingSize: Number.isFinite(servingNum) && servingNum > 0 ? servingNum : prev ? prev.servingSize : null,
    salt_g: parsed.values.salt_g,
    warnings: cards.nutrition.text.trim() ? parsed.warnings : [],
  }
}

export default function App() {
  const [meta, setMeta] = useState(null)
  const [metaError, setMetaError] = useState(null)
  const [step, setStep] = useState('photos') // photos -> review -> result
  const [cards, setCards] = useState({ nutrition: emptyCard(), ingredients: emptyCard() })
  const [review, setReview] = useState(null)
  const [result, setResult] = useState(null)
  const [analysis, setAnalysis] = useState(null) // { category, values, servingSize, salt_g, dataVersion }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [consentFor, setConsentFor] = useState(null) // 'nutrition' | 'ingredients' | null
  const closeConsent = useCallback(() => setConsentFor(null), [])
  const cardsRef = useRef(cards)
  cardsRef.current = cards

  useEffect(() => {
    getMeta()
      .then(setMeta)
      .catch((e) => setMetaError(e.message))
  }, [])

  const patchCard = useCallback((kind, patch) => {
    setCards((c) => ({ ...c, [kind]: { ...c[kind], ...(typeof patch === 'function' ? patch(c[kind]) : patch) } }))
  }, [])

  const onPhoto = async (kind, file) => {
    const old = cardsRef.current[kind]
    if (old.previewUrl) URL.revokeObjectURL(old.previewUrl)
    patchCard(kind, { ...emptyCard(), file, previewUrl: URL.createObjectURL(file), status: 'reading' })
    try {
      const read = await readPhoto(file, kind, (p) => patchCard(kind, { progress: p }))
      patchCard(kind, {
        status: 'done',
        text: read.text,
        source: 'tesseract',
        edited: false,
        confidence: read.confidence,
        uploadBlob: read.uploadBlob,
      })
      if (read.confidence.level === 'low' && meta && meta.gemini && meta.gemini.enabled) setConsentFor(kind)
    } catch (e) {
      patchCard(kind, { status: 'error', error: `The photo could not be read here (${e.message}). You can type the text below.` })
    }
  }

  const onClear = (kind) => {
    const old = cardsRef.current[kind]
    if (old.previewUrl) URL.revokeObjectURL(old.previewUrl)
    patchCard(kind, emptyCard())
  }

  const onTextChange = (kind, text) => {
    patchCard(kind, (c) => ({ text, source: c.source || 'typed', edited: c.source ? true : c.edited }))
  }

  const runGemini = async (kind) => {
    setConsentFor(null)
    const card = cardsRef.current[kind]
    if (!card.uploadBlob) return
    patchCard(kind, { status: 'gemini', error: null })
    try {
      const body = await extractWithGemini(kind, card.uploadBlob)
      const text = kind === 'nutrition' ? geminiNutritionToText(body.data) : geminiIngredientsToText(body.data)
      patchCard(kind, { status: 'done', text, source: 'gemini', edited: false, confidence: null })
    } catch (e) {
      patchCard(kind, { status: 'done', error: e.message || GEMINI_FAILED_MESSAGE })
    }
  }

  const toReview = () => {
    setReview(buildReview(cards, review))
    setStep('review')
    window.scrollTo?.(0, 0)
  }

  const onAnalyze = async () => {
    setBusy(true)
    setError(null)
    const input = {
      category: review.category,
      ingredientsText: review.ingredientsText,
      nutrition: toEngineNutrition(review.values),
    }
    if (review.componentCategories.length) input.componentCategories = review.componentCategories
    if (Number.isFinite(review.servingSize) && Number.isFinite(review.values.energy_kcal)) {
      input.perServingKcal = Math.round((review.values.energy_kcal * review.servingSize) / 100)
    }
    try {
      const body = await analyze(input)
      setResult(body.result)
      setAnalysis({
        category: body.meta.category,
        values: review.values,
        servingSize: review.servingSize,
        salt_g: review.salt_g,
        dataVersion: body.meta.dataVersion,
      })
      setStep('result')
      window.scrollTo?.(0, 0)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const startOver = () => {
    onClear('nutrition')
    onClear('ingredients')
    setReview(null)
    setResult(null)
    setAnalysis(null)
    setStep('photos')
  }

  const geminiEnabled = Boolean(meta && meta.gemini && meta.gemini.enabled)
  const unclassifiedShare = result ? result.ingredients.unclassified / Math.max(1, result.ingredients.total) : 0
  const suggestReread =
    step === 'result' && geminiEnabled && cards.ingredients.uploadBlob && cards.ingredients.source !== 'gemini' && unclassifiedShare >= POST_ANALYSIS.unclassifiedShareSuggestGemini

  return (
    <div className="app">
      <header className="app-header">
        <h1>Food Label Scanner</h1>
        <p className="muted small">Check a packaged food against FSSAI rules. Photos stay on your phone unless you choose to send one.</p>
        <ol className="steps" aria-label="Steps">
          {[
            ['photos', '1. Photos'],
            ['review', '2. Check'],
            ['result', '3. Result'],
          ].map(([s, l]) => (
            <li key={s} aria-current={step === s ? 'step' : undefined} className={step === s ? 'current' : ''}>
              {l}
            </li>
          ))}
        </ol>
      </header>

      {metaError && (
        <p className="error" role="alert">
          The server could not be reached ({metaError}). Please try again in a minute; the free server may be waking up.
        </p>
      )}

      <main>
        {step === 'photos' && (
          <>
            <PhotoCard
              kind="nutrition"
              title="Nutrition table"
              hint="Photograph the nutrition information panel, as flat and well-lit as you can."
              placeholder={'Per 100 g\nEnergy (kcal) 384\nSodium (mg) 1000\n…'}
              card={cards.nutrition}
              geminiEnabled={geminiEnabled}
              onPhoto={(f) => onPhoto('nutrition', f)}
              onTextChange={(t) => onTextChange('nutrition', t)}
              onBetterRead={() => setConsentFor('nutrition')}
              onClear={() => onClear('nutrition')}
            />
            <PhotoCard
              kind="ingredients"
              title="Ingredient list"
              hint="Photograph the full ingredient list, including the INS numbers in brackets."
              placeholder="Refined Wheat Flour (Maida), Palm Oil, Iodised Salt, Thickener (412), …"
              card={cards.ingredients}
              geminiEnabled={geminiEnabled}
              onPhoto={(f) => onPhoto('ingredients', f)}
              onTextChange={(t) => onTextChange('ingredients', t)}
              onBetterRead={() => setConsentFor('ingredients')}
              onClear={() => onClear('ingredients')}
            />
            <div className="actions sticky">
              <button
                type="button"
                className="btn primary wide"
                disabled={!meta || (!cards.nutrition.text.trim() && !cards.ingredients.text.trim())}
                onClick={toReview}
              >
                Continue to check
              </button>
            </div>
          </>
        )}

        {step === 'review' && meta && review && (
          <>
            <ReviewForm meta={meta} review={review} cards={cards} busy={busy} onChange={setReview} onBack={() => setStep('photos')} onAnalyze={onAnalyze} />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </>
        )}

        {step === 'result' && result && meta && (
          <>
            <VerdictBanner result={result} />
            {suggestReread && (
              <div className="card suggestion" role="status">
                <p>Some items weren&apos;t recognised. Re-read the ingredient photo with Gemini?</p>
                <button type="button" className="btn secondary small" onClick={() => setConsentFor('ingredients')}>
                  Re-read the photo
                </button>
              </div>
            )}
            <NutritionSection meta={meta} category={analysis.category} values={analysis.values} servingSize={analysis.servingSize} salt_g={analysis.salt_g} result={result} />
            <AdditivesSection result={result} />
            <IngredientsSection result={result} />
            <ConfidenceNote result={result} />
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setStep('review')}>
                Edit and analyse again
              </button>
              <button type="button" className="btn secondary" onClick={startOver}>
                Scan another product
              </button>
            </div>
          </>
        )}
      </main>

      <footer className="app-footer small muted">
        <p>
          Informational only. Based on FSSAI regulations as captured in dataset version {meta ? meta.dataVersion : '…'}. Not medical or legal
          advice.
        </p>
        <p>Privacy: photos are read on your device. A photo is sent to our server and Google Gemini only if you press &quot;Send this photo&quot;, and it is never stored.</p>
        <p>Contains information from Open Food Facts, available under the Open Database Licence.</p>
      </footer>

      <ConsentDialog
        open={Boolean(consentFor)}
        kindLabel={consentFor ? KIND_LABEL[consentFor] : ''}
        freeTier={Boolean(meta && meta.gemini && meta.gemini.freeTier)}
        onAccept={() => runGemini(consentFor)}
        onDecline={closeConsent}
      />
    </div>
  )
}
