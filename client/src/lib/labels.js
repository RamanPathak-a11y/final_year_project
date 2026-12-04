// Display wording only. Statuses keep the engine's own vocabulary (the raw code is always shown too);
// this file never re-interprets a status or changes its colour.

export const COLOR_WORD = { green: 'Green', yellow: 'Yellow', red: 'Red' }
export const COLOR_ICON = { green: '✓', yellow: '!', red: '✕' }
export const COLOR_RANK = { red: 0, yellow: 1, green: 2 }

export const ADDITIVE_STATUS = {
  permitted: 'Permitted for this category',
  permitted_via_carry_over: 'Permitted through an ingredient (carry-over)',
  permitted_with_conditions: 'Permitted with conditions',
  permitted_general_regulation: 'Permitted by a general rule',
  listed_in_related_category: 'Listed only for a related category',
  no_row_for_category: 'Dataset has no row for this category',
  identified_unverified: 'Identified, not verified for this category',
  unrecognized: 'Not recognised',
  not_permitted_in_category: 'Not permitted in this category',
  prohibited: 'Prohibited',
  not_permitted: 'Not permitted',
}

// Explained in the legend because they are yellow, not banned.
export const STATUS_LEGEND = [
  ['listed_in_related_category', 'The additive is listed for a neighbouring FSSAI category but not this exact one. It is not treated as permission, and it is not a ban.'],
  ['no_row_for_category', 'The dataset has no row for this additive in this category. That can be a gap in the data. It is not a ban.'],
  ['unrecognized', 'The label names a class (for example "Flavour Enhancers") without a name or INS number, or the name is not in the data, so it cannot be checked.'],
]

export const TIER_LABEL = {
  low: 'Low concern',
  moderate: 'Moderate concern',
  high: 'High concern',
  uncertain_opaque: 'Unclear (generic name)',
}

const CATEGORY_LABEL = {
  default: 'Other / not listed',
  beverages: 'Beverages (drinks)',
  snacks_savory: 'Savoury snacks / namkeen',
  bakery_biscuits: 'Bakery / biscuits',
  dairy: 'Dairy',
  confectionery: 'Confectionery / sweets',
  instant_noodles_pasta: 'Instant noodles / pasta',
}

export const pretty = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
export const categoryLabel = (key) => CATEGORY_LABEL[key] || pretty(key)

export const SOURCE_LABEL = {
  tesseract: 'Read by Tesseract',
  gemini: 'Read by Gemini',
  typed: 'Typed',
}
