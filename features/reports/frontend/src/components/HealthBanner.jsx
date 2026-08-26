import { text } from './format'

/** Backend status. Also warns when the weaker fallback embedding is active,
 *  because that materially changes how the similarity numbers should be read. */
export default function HealthBanner({ health, error }) {
  if (error) {
    return (
      <div className="health err">
        <span className="dot err" />
        <strong>Backend unreachable.</strong>
        <span>{error}</span>
        <span className="mono">uvicorn api.main:app --port 8000</span>
      </div>
    )
  }
  if (!health) return null

  if (health.status !== 'ready') {
    return (
      <div className="health err">
        <span className="dot err" />
        <strong>Knowledge base not built.</strong>
        <span>{text(health.hint, 'Run the pipeline first.')}</span>
        <span className="mono">python run_pipeline.py</span>
      </div>
    )
  }

  const fallback = health.is_fallback_embedding
  return (
    <div className={`health${fallback ? ' warn' : ''}`}>
      <span className={`dot${fallback ? ' warn' : ''}`} />
      <span>
        <strong>{Number(health.records).toLocaleString()}</strong> startup records indexed
      </span>
      <span>·</span>
      <span className="mono">{text(health.model)}</span>
      <span>·</span>
      <span className="mono">{text(health.search)}</span>
      {fallback && (
        <>
          <span>·</span>
          <span>
            Using the TF-IDF fallback: it matches shared vocabulary, not meaning.
            Install <span className="mono">sentence-transformers</span> and rebuild for stronger matching.
          </span>
        </>
      )}
    </div>
  )
}
