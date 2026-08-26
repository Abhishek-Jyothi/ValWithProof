/** Recommended plans for your product.
 *
 *  Sourced from a curated ten-category benchmark table, NOT from the startup
 *  knowledge base. That distinction is stated up front and repeated in
 *  Limitations: every other figure in this report is arithmetic over retrieved
 *  companies, and presenting a looked-up price beside them without marking it
 *  would quietly break that guarantee.
 *
 *  The band is split across the named tiers so each plan carries its own
 *  amount -- a reader should not have to divide "$8-$30/user/month" by eye to
 *  work out what to charge for Pro. */
export default function PricingPanel({ pricing }) {
  if (!pricing?.available) return null

  const tiers = pricing.tiers || []

  return (
    <div className="card">
      <h2>Recommended plans for your product</h2>
      <p className="card-note">
        A starting price ladder, built by splitting the{' '}
        <b>{pricing.typical_pricing}</b> benchmark band across the tiers
        products in this category typically ship. These figures come from a
        curated benchmark of ten software categories &mdash; <b>not</b> from the
        company database, and not from the comparables above. Use them to check
        a price is in the right ballpark; they are not evidence about what your
        customers will pay.
      </p>

      {tiers.length > 0 && (
        <>
          <div className="plans">
            {tiers.map((t) => (
              <div
                className={`plan${t.is_free ? ' free' : ''}${t.is_custom ? ' custom' : ''}`}
                key={t.name}
              >
                <div className="plan-name">{t.name}</div>
                <div className="plan-price">
                  {t.price_label}
                  {!t.is_free && <span className="plan-unit">/{t.unit}</span>}
                </div>
                {t.note && <div className="plan-note">{t.note}</div>}
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Tiers step up multiplicatively, the shape real price pages use. The
            cheapest paid tier and the most expensive one are the benchmark band
            exactly; tiers between them are interpolated and rounded to
            publishable numbers.
          </p>
        </>
      )}

      <div className="metrics" style={{ marginTop: 16 }}>
        <div className="metric">
          <div className="metric-v">{pricing.typical_pricing}</div>
          <div className="metric-k">Benchmark band</div>
          <div className="metric-b">{pricing.rationale}</div>
        </div>
        <div className="metric">
          <div className="metric-v metric-v-sm">{pricing.benchmark_industry}</div>
          <div className="metric-k">Benchmark used</div>
          <div className="metric-b">
            matched on {pricing.matched_on}
            {pricing.is_approximate && pricing.source_industry
              ? `; ${pricing.source_industry} has no row of its own, so this is an approximation`
              : ''}
          </div>
        </div>
      </div>

      {pricing.cautions?.length > 0 && (
        <ul className="plain" style={{ marginTop: 13 }}>
          {pricing.cautions.map((c) => (
            <li key={c} className="hint" style={{ marginBottom: 6 }}>
              Note: {c}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
