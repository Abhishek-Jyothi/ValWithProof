import { pct, scoreColor } from './format'

export default function ScoreBreakdown({ score }) {
  return (
    <div className="card">
      <h2>Score breakdown</h2>
      <p className="card-note">
        A transparent weighted formula, not a trained model. Weakly evidenced
        components are pulled toward the neutral midpoint rather than scored
        zero, so missing data never reads as bad news.
      </p>

      {score.components.map((c) => (
        <div className="comp" key={c.key}>
          <div className="comp-top">
            <div className="comp-name">{c.label}</div>
            <div className="track">
              <div
                className="fill"
                style={{ width: `${c.score}%`, background: scoreColor(c.score) }}
              />
            </div>
            <div className="comp-score">{Math.round(c.score)}</div>
            <div className="comp-weight">x{c.weight.toFixed(2)}</div>
          </div>
          <div className="comp-why">{c.rationale}</div>
          <div className="comp-meta">
            Contributes {c.contribution.toFixed(1)} points · component confidence {pct(c.confidence)}
          </div>
        </div>
      ))}

      <div className="comp" style={{ borderTop: '1.5px solid var(--text)', marginTop: 6 }}>
        <div className="comp-top">
          <div className="comp-name">Validation score</div>
          <div />
          <div className="comp-score">{score.total.toFixed(1)}</div>
          <div className="comp-weight">{pct(score.confidence)}</div>
        </div>
      </div>
    </div>
  )
}
