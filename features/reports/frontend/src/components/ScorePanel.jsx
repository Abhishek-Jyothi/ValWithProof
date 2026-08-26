import { pct, scoreColor, scoreFill } from './format'

export default function ScorePanel({ score, idea, pdfUrl, generatedOn }) {
  // A score computed from an unparseable idea describes the words, not the
  // idea. Say so loudly rather than letting the number stand on its own.
  const vague = score.idea_too_vague
  const colour = vague ? 'var(--text-3)' : scoreColor(score.total)
  const fill = vague ? 'var(--border-strong)' : scoreFill(score.total)

  // Circumference of the r=64 ring, so the dash offset can encode the score.
  const C = 2 * Math.PI * 64
  const offset = C - (Math.min(100, Math.max(0, score.total)) / 100) * C

  return (
    <div className="card">
      {vague && (
        <div className="error-box" style={{ marginBottom: 16 }}>
          <b>This idea could not be parsed clearly enough to validate.</b> The
          comparables below were matched on the words you supplied, not on an
          understood concept. Add the customer, the problem and how it is
          delivered, then run it again.
        </div>
      )}

      <div className="score-head">
        <div className="score-dial">
          <svg viewBox="0 0 150 150" aria-hidden="true">
            <circle className="ring-bg" cx="75" cy="75" r="64" />
            <circle
              className="ring-fg"
              cx="75"
              cy="75"
              r="64"
              stroke={fill}
              strokeDasharray={C}
              strokeDashoffset={offset}
            />
          </svg>
          <div>
            <div className="score-num" style={{ color: colour }}>
              {Math.round(score.total)}
            </div>
            <div className="score-den">out of 100</div>
          </div>
        </div>

        <div className="score-body">
          <div className="score-band" style={{ color: colour }}>{score.band}</div>
          <div className="score-rec"><b>Recommendation:</b> {score.recommendation}</div>

          <div className="conf-row">
            <span>
              <b>{pct(score.confidence)}</b>
              Evidence confidence
              <br />
              <span className="hint">how well the data supports this score</span>
            </span>
            <span>
              <b>{pct(idea.confidence)}</b>
              Idea clarity
              <br />
              <span className="hint">how clearly the idea itself was parsed</span>
            </span>
          </div>

          <div className="form-row">
            <a className="btn small" href={pdfUrl} target="_blank" rel="noreferrer">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12M7 11l5 5 5-5M4 20h16" />
              </svg>
              Download PDF report
            </a>
            <span className="hint">Generated {generatedOn}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
