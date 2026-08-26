/* Small shared pieces used across views. */

export const Stars = ({ value, size }) => {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <span className="stars" style={size ? { fontSize: size } : undefined}>
      {'★'.repeat(full)}{half ? '⯨' : ''}
      <span style={{ color: '#d7e5dc' }}>{'★'.repeat(5 - full - (half ? 1 : 0))}</span>
    </span>
  );
};

export const TierPill = ({ mentor }) => (
  <span className="tier" style={{ background: mentor.tier?.color ?? 'var(--g600)' }}>
    {mentor.tier?.tier} · {mentor.tier?.credits} cr
  </span>
);

export const Verified = ({ mentor }) => {
  const n = [mentor.idVerified, mentor.linkedinVerified, mentor.companyVerified].filter(Boolean).length;
  return <span className="vbadge">✓ {n}/3 verified</span>;
};

export const MentorTag = () => <span className="tag g">◆ Business mentor</span>;

export const TBox = ({ n, label }) => (
  <div className="tbox"><div className="n">{n}</div><div className="l">{label}</div></div>
);

export const Empty = ({ icon, children }) => (
  <div className="card empty"><span className="ico">{icon}</span>{children}</div>
);

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="loading"><span className="spin"/> {label}</div>
);

export const ErrorBar = ({ error, onRetry }) => (
  <div className="errbar">
    <span>⚠️</span>
    <div style={{ flex: 1 }}>
      <b>{error.status === 0 ? 'Cannot reach the server' : 'Something went wrong'}</b>
      <div style={{ marginTop: 3 }}>{error.message}</div>
      {error.detail && <div className="help">
        {typeof error.detail === 'string' ? error.detail : JSON.stringify(error.detail)}</div>}
    </div>
    {onRetry && <button className="btn sm" onClick={onRetry}>Retry</button>}
  </div>
);

export const Modal = ({ children, onClose }) => (
  <div className="mwrap" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal">{children}</div>
  </div>
);
