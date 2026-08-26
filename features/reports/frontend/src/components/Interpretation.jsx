const ROWS = [
  ['Primary industry', (i) => i.industry],
  ['Sub-industry', (i) => i.sub_industry],
  ['Other candidates', (i) => i.industry_candidates?.slice(1, 4).join(', ')],
  ['Technology', (i) => i.technology?.join(', ')],
  ['Customer', (i) => i.customer],
  ['Other segments', (i) => i.customer_segments?.slice(1).join(', ')],
  ['Business model', (i) => i.business_model],
  ['Problem', (i) => i.problem],
]

/** Everything downstream depends on these labels, so they are shown up front
 *  where a wrong one is obvious rather than buried in an appendix. Rows the
 *  extractor couldn't resolve are simply omitted rather than shown as
 *  "not determined" -- an absent row is a cleaner signal than a placeholder
 *  string, and it keeps the table from implying every field is equally
 *  load-bearing when several are just colour. */
export default function Interpretation({ idea }) {
  const rows = ROWS
    .map(([label, get]) => [label, get(idea)])
    .filter(([, value]) => value != null && value !== '' && value !== 'nan')

  return (
    <div className="card">
      <h2>How the idea was interpreted</h2>
      <p className="card-note">
        Extracted by keyword and taxonomy rules, so every label traces to a term
        in your text. Check these -- if the industry or customer is wrong, the
        comparables below will be too.
      </p>

      <div className="table-wrap">
        <table>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td style={{ width: 190, color: 'var(--text-2)' }}>{label}</td>
                <td><b>{value}</b></td>
              </tr>
            ))}
            <tr>
              <td style={{ color: 'var(--text-2)' }}>Keywords</td>
              <td>
                {idea.keywords?.slice(0, 8).map((k) => (
                  <span key={k} className="pill ok" style={{ marginLeft: 0, marginRight: 6 }}>{k}</span>
                ))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {idea.notes?.length > 0 && (
        <ul className="plain" style={{ marginTop: 14 }}>
          {idea.notes.map((n) => (
            <li key={n} style={{ color: 'var(--text-2)', fontSize: 12.5 }}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
