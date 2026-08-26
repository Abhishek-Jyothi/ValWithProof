/** Customer personas.
 *
 *  Deliberately styled as guidance rather than evidence: everything else in
 *  the report is a count over retrieved records, and these are templates keyed
 *  off the matched customer segment. The header says so in the first sentence
 *  rather than leaving it to the Limitations section, because a persona reads
 *  as authoritative whether or not it earned it. */
export default function Personas({ personas, buyerUserNote }) {
  if (!personas?.length) return null

  const ROWS = [
    ['Situation', (p) => p.context],
    ['What they want', (p) => p.goals],
    ['What hurts today', (p) => p.pains],
    ['What starts the search', (p) => p.trigger],
    ['Why they say no', (p) => p.objection],
    ['How a purchase happens', (p) => p.buying_role],
  ]

  return (
    <div className="card">
      <h2>Customer personas</h2>
      <p className="card-note">
        Built from the customer segment your wording matched, using fixed
        templates &mdash; so every line traces back to that segment. These are
        hypotheses to test, <b>not research</b>: the database records companies,
        not their buyers. Five interviews with real people in the primary
        segment will tell you more than this section, and may contradict it.
      </p>

      <div className="personas">
        {personas.map((p) => (
          <div className={`persona${p.is_primary ? ' primary' : ''}`} key={p.segment}>
            <div className="persona-head">
              <span className={`tier${p.is_primary ? ' primary' : ''}`}>
                {p.is_primary ? 'Primary' : 'Secondary'}
              </span>
              <b>{p.title}</b>
              <span className="persona-seg">{p.segment}</span>
            </div>

            <dl className="persona-body">
              {ROWS.map(([label, get]) => {
                const v = get(p)
                if (!v || (Array.isArray(v) && !v.length)) return null
                return (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {Array.isArray(v)
                        ? <ul className="plain">{v.map((x) => <li key={x}>{x}</li>)}</ul>
                        : v}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ))}
      </div>

      {buyerUserNote && (
        <div className="split-buyer">
          <b>The buyer and the user are not the same person.</b> {buyerUserNote}
        </div>
      )}
    </div>
  )
}
