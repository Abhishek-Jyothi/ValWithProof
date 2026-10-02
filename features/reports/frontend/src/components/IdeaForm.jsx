import { useState } from 'react'
import Icon from './Icon'

export default function IdeaForm({ onSubmit, busy, examples, topK, setTopK }) {
  const [value, setValue] = useState('')
  const tooShort = value.trim().length > 0 && value.trim().length < 12

  function submit(e) {
    e.preventDefault()
    const idea = value.trim()
    if (idea.length >= 3 && !busy) onSubmit(idea)
  }

  return (
    <form className="card idea-form" onSubmit={submit}>
      <h2>Describe the idea</h2>
      <p className="card-note">
        Include the customer, the problem and how it is delivered. The more
        specific the description, the closer the comparables it retrieves.
      </p>

      <label htmlFor="idea-input" className="sr-only">Your startup idea</label>
      <textarea
        id="idea-input"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="e.g. AI platform that helps small restaurants predict food demand and reduce food waste."
        onKeyDown={(e) => {
          // Ctrl/Cmd+Enter submits - the textarea is multi-line, so a bare
          // Enter has to keep inserting newlines.
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
        }}
      />

      <div className="form-row">
        <button className="btn" type="submit" disabled={busy || value.trim().length < 3}>
          {busy ? (
            <>
              <span className="sk" style={{ width: 74, height: 11, display: 'block' }} />
              Analysing…
            </>
          ) : (
            <><Icon name="sparkle" size={16} /> Validate idea</>
          )}
        </button>

        <label className="toggle">
          Comparables
          <select value={topK} onChange={(e) => setTopK(Number(e.target.value))}>
            {[25, 50, 100, 150].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>

        <span className="hint">
          {tooShort
            ? 'A longer description retrieves better matches.'
            : 'Ctrl+Enter to submit'}
        </span>
      </div>

      {examples?.length > 0 && (
        <>
          <p className="section-label" style={{ marginTop: 20 }}>Try one</p>
          <div className="examples">
            {examples.map((ex) => (
              <button type="button" key={ex} className="chip" onClick={() => setValue(ex)}>
                {ex.length > 62 ? `${ex.slice(0, 62)}...` : ex}
              </button>
            ))}
          </div>
        </>
      )}
    </form>
  )
}
