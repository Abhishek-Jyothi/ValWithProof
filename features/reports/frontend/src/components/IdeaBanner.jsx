import Icon from './Icon'

/**
 * What replaced the idea form.
 *
 * The idea is collected once, on the ValWithProof home page, and travels to
 * every feature as ?idea=. This shows which idea is being validated and gives
 * one way back to change it — target="_top" because this app runs inside the
 * product shell's frame, and the link has to move the whole page, not the frame.
 *
 * With no idea in the URL this is the empty state: nothing to validate yet.
 */
export default function IdeaBanner({ idea, home, busy }) {
  if (!idea) {
    return (
      <div className="card">
        <h2>No idea yet</h2>
        <p className="card-note" style={{ marginBottom: 16 }}>
          Describe your idea once on the ValWithProof home page and it runs here,
          in the prototype generator, in the API engine and in expert matching —
          without typing it four times.
        </p>
        <a className="btn" href={home} target="_top" rel="noopener">
          <Icon name="sparkle" size={16} /> Write your idea
        </a>
      </div>
    )
  }

  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="section-label" style={{ margin: '0 0 6px' }}>
          {busy ? 'Validating' : 'Validated'}
        </p>
        <p style={{ margin: 0, lineHeight: 1.55 }}>{idea}</p>
      </div>
      <a
        className="btn ghost"
        href={home}
        target="_top"
        rel="noopener"
        style={{ flex: 'none' }}
      >
        Change idea
      </a>
    </div>
  )
}
