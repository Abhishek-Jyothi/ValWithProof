import { useMemo, useState } from 'react'
import { money, text } from './format'

const COLUMNS = [
  { key: 'rank', label: '#', width: 40 },
  { key: 'startup_name', label: 'Company', sortable: true },
  { key: 'similarity', label: 'Match', sortable: true, num: true },
  { key: 'industry', label: 'Industry', sortable: true },
  { key: 'country', label: 'Country', sortable: true },
  { key: 'status', label: 'Status', sortable: true },
  { key: 'money', label: 'Funding', sortable: true, num: true },
]

export default function ComparablesTable({ comparables, bands }) {
  const [sort, setSort] = useState({ key: 'similarity', dir: 'desc' })
  const [query, setQuery] = useState('')
  const [productsOnly, setProductsOnly] = useState(false)

  const rows = useMemo(() => {
    let out = comparables.map((c, i) => ({
      ...c,
      rank: i + 1,
      // Sorting on a single money column has to fall back to valuation, or
      // rows with only a valuation would sort as if they had nothing.
      money: c.funding ?? c.valuation ?? null,
    }))

    if (productsOnly) out = out.filter((r) => r.is_tech_product !== false)

    const q = query.trim().toLowerCase()
    if (q) {
      out = out.filter((r) =>
        [r.startup_name, r.industry, r.country, r.description]
          .some((f) => f && String(f).toLowerCase().includes(q)))
    }

    const { key, dir } = sort
    const mul = dir === 'asc' ? 1 : -1
    return [...out].sort((a, b) => {
      const x = a[key], y = b[key]
      // Nulls always sort last regardless of direction: a missing funding
      // figure is unknown, not zero, and should not lead the table.
      if (x == null && y == null) return 0
      if (x == null) return 1
      if (y == null) return -1
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * mul
      return String(x).localeCompare(String(y)) * mul
    })
  }, [comparables, sort, query, productsOnly])

  const hiddenLocal = comparables.filter((c) => c.is_tech_product === false).length

  function toggleSort(key) {
    setSort((s) => s.key === key
      ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
      : { key, dir: key === 'startup_name' || key === 'industry' ? 'asc' : 'desc' })
  }

  return (
    <div className="card">
      <h2>Closest comparable companies</h2>
      <p className="card-note">
        The evidence the numbers are drawn from. Read it and judge whether
        retrieval actually found your market -- that check matters more than the
        score itself.
      </p>

      <div className="controls">
        <input
          type="search"
          placeholder="Filter by name, industry, country..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="toggle">
          <input
            type="checkbox"
            checked={productsOnly}
            onChange={(e) => setProductsOnly(e.target.checked)}
          />
          Product companies only
          {hiddenLocal > 0 && <span className="hint">({hiddenLocal} local)</span>}
        </label>
        <span className="hint" style={{ marginLeft: 'auto' }}>
          {rows.length} of {comparables.length} shown
        </span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  className={[c.sortable ? 'sortable' : '', c.num ? 'num' : ''].join(' ')}
                  style={c.width ? { width: c.width } : undefined}
                  onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                  // Screen readers announce sort state from aria-sort; the
                  // arrow alone is invisible to them.
                  aria-sort={c.sortable
                    ? (sort.key === c.key
                      ? (sort.dir === 'asc' ? 'ascending' : 'descending')
                      : 'none')
                    : undefined}
                >
                  {c.label}
                  {sort.key === c.key && (sort.dir === 'asc' ? ' ↑' : ' ↓')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.record_id}>
                <td style={{ color: 'var(--text-3)' }}>{r.rank}</td>
                <td>
                  <b>
                    {r.startup_name
                      ? (
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(`${r.startup_name} startup`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="company-link"
                          title="Search the web for this company"
                        >
                          {r.startup_name}
                        </a>
                      )
                      : text(r.startup_name)}
                  </b>
                  {r.is_tech_product === false && <span className="pill">local</span>}
                  {r.demand_rating != null && (
                    <span className="pill ok" title={`${r.demand_reviews ?? 0} reviews`}>
                      {Number(r.demand_rating).toFixed(1)}★ · {r.demand_reviews ?? 0}
                    </span>
                  )}
                  {r.description && (
                    <div className="desc">
                      {r.description.length > 116
                        ? `${r.description.slice(0, 116)}...`
                        : r.description}
                    </div>
                  )}
                </td>
                <td className="num">
                  <div className="simbar">
                    <span>{r.similarity?.toFixed(2)}</span>
                    <span className="mini">
                      <span style={{
                        width: `${Math.min(100, (r.similarity / (bands?.high || 0.6)) * 100)}%`,
                      }} />
                    </span>
                  </div>
                </td>
                <td>{text(r.industry)}</td>
                <td>{text(r.country)}</td>
                <td>{text(r.status)}</td>
                <td className="num">
                  {r.funding != null
                    ? money(r.funding)
                    : r.valuation != null
                      ? <span title="valuation, not funding">{money(r.valuation)} val.</span>
                      : '--'}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={COLUMNS.length} style={{ textAlign: 'center', color: 'var(--text-2)', padding: 26 }}>
                No comparables match this filter.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="hint" style={{ marginTop: 11 }}>
        Company names link to a web search &mdash; the knowledge base doesn't
        store a verified homepage for every source, so a search link is the
        one destination that's always correct. Rows marked <span className="pill">local</span> read
        as local businesses rather than product companies and are excluded
        from competitive counts. A <span className="pill ok">4.5★ · 120</span> badge
        is Product Hunt user reception &mdash; rating and review count. Match
        is cosine similarity between embeddings, where 1.00 is identical text.
      </p>
    </div>
  )
}
