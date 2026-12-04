// Shows the engine's own confidence block, unedited, plus the provisional-threshold disclaimer.
export default function ConfidenceNote({ result }) {
  const c = result.confidence
  return (
    <section className="card confidence-note" aria-labelledby="confidence-title">
      <h2 id="confidence-title">How sure is this?</h2>
      <p>
        Confidence: <strong>{c.level}</strong>
      </p>
      <ul className="small">
        <li>Nutrition cut-offs verified: {c.thresholdsVerified ? 'yes' : 'no. The "High" cut-offs are provisional until FSSAI finalises its rule.'}</li>
        <li>Additives that could not be fully verified: {c.unverifiedAdditives}</li>
        <li>Unclassified ingredients: {c.unclassifiedIngredients}</li>
      </ul>
    </section>
  )
}
