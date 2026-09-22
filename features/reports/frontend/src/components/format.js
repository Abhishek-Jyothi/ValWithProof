// Shared formatters. Every value from the API can be null - missing data is
// expected throughout this dataset - so each helper handles that explicitly
// rather than rendering "null" or "NaN" into the page.

export function money(v) {
  if (v == null || Number.isNaN(v)) return '--'
  const n = Number(v)
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(1).replace(/\.0$/, '')}B`
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(0)}K`
  return `$${n.toLocaleString()}`
}

export const num = (v) => (v == null ? '--' : Number(v).toLocaleString())

export const pct = (v, digits = 0) =>
  v == null ? '--' : `${(Number(v) * 100).toFixed(digits)}%`

export const text = (v, fallback = '--') =>
  v == null || v === '' || v === 'nan' ? fallback : String(v)

// Shared across the score dial, the component bars and the table.
// Returns the *text-safe* shade of each semantic colour: the 500-level
// fills (#0B2545 / #A2ACB8 / #E9776C) are all below 4.5:1 on white, so
// coloured numerals use the darker stop instead.
export function scoreColor(v) {
  if (v >= 65) return 'var(--success-text)'
  if (v >= 45) return 'var(--warning-text)'
  return 'var(--error-text)'
}

// Saturated equivalents, for bars and rings where the colour is a fill
// rather than text and the brighter shade reads better.
export function scoreFill(v) {
  if (v >= 65) return 'var(--success)'
  if (v >= 45) return 'var(--warning)'
  return 'var(--error)'
}
