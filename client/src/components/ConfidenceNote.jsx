// Shows the engine's own confidence block, unedited, plus the provisional-threshold disclaimer.
export default function ConfidenceNote({ result }) {
  const c = result.confidence
  return (
    <section className="panel" aria-labelledby="confidence-title">
      <h2 id="confidence-title" className="panel-title">
        How sure is this?
      </h2>
      <p className="small muted">
        Confidence: <strong className="w600 text">{c.level}</strong>
      </p>
      <ul className="small muted plain-list">
        <li>Nutrition cut-offs verified: {c.thresholdsVerified ? 'yes' : 'no. The "High" cut-offs are provisional until FSSAI finalises its rule.'}</li>
        <li>Additives that could not be fully verified: {c.unverifiedAdditives}</li>
        <li>Unclassified ingredients: {c.unclassifiedIngredients}</li>
      </ul>
    </section>
  )
}
