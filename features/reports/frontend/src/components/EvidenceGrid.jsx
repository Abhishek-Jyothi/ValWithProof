import { money, num } from './format'

// Below this many underlying records, a ratio or median is more likely to
// mislead than inform ("0 / 0 of 2" reads as a clean result when it is really
// no data at all). Mirrors the thresholds vwp/stats.py uses to decide when a
// caveat is warranted; here they decide whether the metric is shown at all.
const MIN_SAMPLE = 3

// Cosine similarity is meaningless to anyone who has not worked with
// embeddings, and "0.41" invites the reader to treat it as a percentage --
// it is not one. The number stays available as fine print, but the headline
// is the plain reading of it. Bands follow config.SIM_BANDS: >= high is a
// direct competitor, >= medium is the same market from a different angle.
function similarityWords(v, bands) {
  if (v == null) return { word: 'None found', tone: 'bad' }
  const high = bands.high ?? 0.35
  const medium = bands.medium ?? 0.25
  if (v >= high + (1 - high) * 0.35) return { word: 'Nearly identical', tone: 'bad' }
  if (v >= high) return { word: 'Very similar', tone: 'warn' }
  if (v >= medium) return { word: 'Loosely similar', tone: 'ok' }
  return { word: 'Not much like it', tone: 'ok' }
}

export default function EvidenceGrid({ stats }) {
  const bands = stats.band_thresholds || {}
  const sim = similarityWords(stats.top_similarity, bands)

  const metrics = [
    // --- how crowded is this space? -------------------------------------
    // Corpus-wide counts: the denominator is the whole knowledge base, so
    // these stay meaningful even when the numerator is 0.
    {
      v: num(stats.corpus_comparables),
      k: 'Similar companies exist',
      b: `found by searching all ${num(stats.corpus_size)} companies in our database`,
    },
    {
      v: num(stats.corpus_direct),
      k: 'Are close competitors',
      b: stats.corpus_direct === 0
        ? 'nobody is doing almost exactly this - which can mean an opening, or that the market never formed'
        : 'close enough that they are solving the same problem you are',
    },
    {
      v: sim.word,
      k: 'The nearest company is',
      b: `the single closest match we found (similarity ${stats.top_similarity?.toFixed(2) ?? '--'} out of 1.00)`,
      small: true,
    },

    // --- did users and investors actually respond? -----------------------
    stats.demand_products >= MIN_SAMPLE && {
      v: `${num(stats.demand_well_received)} of ${num(stats.demand_products)}`,
      k: 'Got good user reviews',
      b: 'similar products that launched publicly and were rated 4+ stars by real users',
    },
    {
      v: num(stats.funded_count),
      k: 'Have raised money',
      b: `out of ${num(stats.funding_pool_size)} similar companies we checked - proof investors back this space`,
    },
    stats.disclosed_amount_count >= MIN_SAMPLE && {
      v: money(stats.median_funding),
      k: 'Typical amount raised',
      b: `the middle figure among the ${num(stats.disclosed_amount_count)} companies that said how much they raised`,
    },

    // --- how did they end up? --------------------------------------------
    stats.valuation_known >= MIN_SAMPLE && {
      v: num(stats.unicorn_count),
      k: 'Reached $1B+ in value',
      b: `out of the ${num(stats.valuation_known)} whose value we know - shows how big this can get`,
    },
    stats.known_status >= MIN_SAMPLE && {
      v: `${num(stats.success_count)} sold, ${num(stats.dead_count)} closed`,
      k: 'How things ended',
      b: `for the ${num(stats.known_status)} companies where we know the outcome; the rest are still running or unrecorded`,
    },

    // --- where is this happening? ----------------------------------------
    stats.country_known >= MIN_SAMPLE && stats.dominant_country && {
      v: stats.dominant_country,
      k: 'Most are based in',
      b: `${num(stats.dominant_country_count)} of the ${num(stats.country_known)} that list a location - other regions may be less contested`,
      small: true,
    },
  ].filter(Boolean)

  const omitted = 9 - metrics.length

  return (
    <div className="card">
      <h2>Evidence at a glance</h2>
      <p className="card-note">
        We searched {num(stats.corpus_size)} real companies for ones like your
        idea, then counted what happened to them. Every number below is
        straight arithmetic on those records &mdash; nothing here is written or
        guessed by AI. Figures resting on too few companies to be meaningful
        are left out instead of shown as a falsely precise ratio.
      </p>

      <div className="metrics">
        {metrics.map((m) => (
          <div className="metric" key={m.k}>
            <div className={`metric-v${m.small ? ' metric-v-sm' : ''}`}>{m.v}</div>
            <div className="metric-k">{m.k}</div>
            <div className="metric-b">{m.b}</div>
          </div>
        ))}
      </div>

      {omitted > 0 && (
        <p className="hint" style={{ marginTop: 11 }}>
          {omitted} other figure{omitted > 1 ? 's were' : ' was'} left out
          because too few companies had that information to say anything
          reliable. See Limitations at the bottom for what the data cannot tell
          you.
        </p>
      )}
    </div>
  )
}
