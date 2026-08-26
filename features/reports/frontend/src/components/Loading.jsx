export default function Loading({ label = 'Searching the knowledge base...' }) {
  return (
    <div className="card loading">
      <div className="spinner" />
      <div>{label}</div>
    </div>
  )
}
