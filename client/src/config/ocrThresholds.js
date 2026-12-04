// Every OCR confidence cut-off lives here, and nowhere else.
// These are STARTING values. Tune them against real label photos and record results in docs/ocr-results.md.

export const PREPROCESS = {
  maxLongSide: 2000, // px: phone photos are downscaled to this before OCR (and before any Gemini upload)
  contrast: 1.35, // multiplier applied around mid-grey
  threshold: null, // 0-255 to binarise, or null to keep greyscale
  jpegQuality: 0.85, // for the downscaled copy that may be uploaded
}

export const INGREDIENTS = {
  minMeanConfidence: 70, // Tesseract mean word confidence (0-100)
  lowWordConfidence: 60, // a word below this counts as "weak"
  maxWeakWordShare: 0.3, // more than this share of weak words -> low
  minChars: 25, // shorter text is probably a failed read
  minSeparators: 2, // an ingredient list has commas/semicolons
  maxNoiseShare: 0.25, // share of tokens that look like noise ("~|^", "lI1l")
}

export const NUTRITION = {
  minMeanConfidence: 65,
  // How many of the key nutrients (sodium, saturated fat, a sugar value, energy) must be parsed.
  minKeyNutrients: 3,
}

// After analysis: suggest a better read when this share of ingredients is unclassified.
export const POST_ANALYSIS = {
  unclassifiedShareSuggestGemini: 0.3,
}

// Score shown on the badge is the mean word confidence, rounded.
export const SCORE_DECIMALS = 0
