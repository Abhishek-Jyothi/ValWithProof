import { num, pct } from './format'

/** The second evidence layer. Kept visually distinct from the funding
 *  sections because it answers a different question: did users react, not
 *  did investors fund. */
export default function DemandPanel({ stats }) {
  const has = stats.demand_products > 0

  return (
    <div className="card">
      <h2>Demand evidence (user reception)</h2>
      <p className="card-note">
        Every other section measures what investors did. This measures whether
        users reacted to comparable products &mdash; the layer a startup-only
        knowledge base cannot see.
      </p>

      {!has ? (
        <div className="error-box" style={{
          background: '#f5f6f8', borderColor: '#dde0e5', color: '#000000',
        }}>
          No comparable product launch carries user-reception data for this
          idea. Product Hunt covers developer and consumer tools well and
          vertical B2B poorly, so its silence is not evidence against the idea
          &mdash; but it does mean this report still cannot show customer pull.
        </div>
      ) : (
        <>
          <div className="metrics">
            <div className="metric">
              <div className="metric-v">{num(stats.demand_well_received)}</div>
              <div className="metric-k">Well received</div>
              <div className="metric-b">
                of {num(stats.demand_products)} launches &mdash; 4.0+ rating on
                10+ reviews, both required
              </div>
            </div>
            <div className="metric">
              <div className="metric-v">
                {stats.demand_mean_rating?.toFixed(2) ?? '--'}
              </div>
              <div className="metric-k">Mean rating (of 5)</div>
              <div className="metric-b">self-selected, so skews positive</div>
            </div>
            <div className="metric">
              <div className="metric-v">{num(stats.demand_total_reviews)}</div>
              <div className="metric-k">Total reviews</div>
              <div className="metric-b">
                more honest engagement signal than the rating
              </div>
            </div>
            <div className="metric">
              <div className="metric-v">{num(stats.demand_total_comments)}</div>
              <div className="metric-k">Total comments</div>
              <div className="metric-b">discussion volume across launches</div>
            </div>
          </div>
          <p className="hint" style={{ marginTop: 11 }}>
            {pct(stats.demand_well_received / Math.max(stats.demand_products, 1))} of
            comparable launches landed well with users.
          </p>
        </>
      )}
    </div>
  )
}
