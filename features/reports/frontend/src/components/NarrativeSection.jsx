export default function NarrativeSection({ title, items, note, variant = '', className = '' }) {
  if (!items?.length) return null
  return (
    <div className={`card ${className}`}>
      <h2>{title}</h2>
      {note && <p className="card-note">{note}</p>}
      <ul className={`plain ${variant}`}>
        {items.map((it, i) => <li key={i}>{it}</li>)}
      </ul>
    </div>
  )
}
