import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState } from '../lib/useApi.jsx';
import Portrait from '../components/Portrait.jsx';
import { Stars, TierPill, Verified, TBox, Empty, ErrorBar, Spinner } from '../components/atoms.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Match() {
  const { state } = useAppState();
  const toast = useToast();
  const { taxonomy, rules } = state.config;

  const [form, setForm] = useState({
    idea: '', domain: '', stage: '', geo: '', lang: '',
    challenges: [], win: state.account.workingHours ?? [9, 22]
  });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const patch = p => setForm(f => ({ ...f, ...p }));

  const toggleTopic = t => setForm(f => {
    if (f.challenges.includes(t)) return { ...f, challenges: f.challenges.filter(x => x !== t) };
    if (f.challenges.length >= rules.maxChallenges) { toast(`Pick at most ${rules.maxChallenges}`); return f; }
    return { ...f, challenges: [...f.challenges, t] };
  });

  const run = async () => {
    if (!form.idea.trim()) return;
    setBusy(true); setError(null);
    try {
      const out = await api.match(form, form.win, 4);
      setForm(f => ({ ...f, ...out.brief }));
      setResult(out);
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  const Select = ({ label, field, options, blank }) => (
    <div>
      <label className="f">{label}</label>
      <select className="inp" value={form[field] ?? ''} onChange={e => patch({ [field]: e.target.value })}>
        {blank && <option value="">{blank}</option>}
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  return <>
    <h1>Find a mentor</h1>
    <p className="sub">
      Describe what you're building and where you're stuck. The brief goes through our <b>analysis
      pipeline</b> — it infers your domain, stage and market from the text, then ranks mentors on skill
      match, domain, experience depth, session quality, reliability and schedule fit.
    </p>

    {error && <ErrorBar error={error} onRetry={run}/>}

    <div className="card pad" style={{ marginBottom: 18 }}>
      <h2>Your brief</h2>
      <p className="help" style={{ marginBottom: 13 }}>
        The mentor reads this before the meeting. Leave the dropdowns blank and the pipeline will infer them.
      </p>
      <label className="f">The idea and what you're stuck on</label>
      <textarea className="inp" value={form.idea} onChange={e => patch({ idea: e.target.value })}
        placeholder="What it does, who it's for, the traction you have, and the decision you're stuck on."/>

      <div className="grid g4" style={{ marginTop: 13 }}>
        <Select label="Domain" field="domain" options={taxonomy.domains} blank="Infer from my brief"/>
        <Select label="Stage" field="stage" options={taxonomy.stages} blank="Infer from my brief"/>
        <Select label="Primary market" field="geo" options={taxonomy.geos} blank="Infer from my brief"/>
        <Select label="Language" field="lang" options={taxonomy.langs} blank="No preference"/>
      </div>

      <div style={{ marginTop: 14 }}>
        <label className="f">Business areas — pick up to {rules.maxChallenges}, or let the pipeline suggest them</label>
        <div className="row wrap" style={{ gap: 7 }}>
          {taxonomy.topics.map(t => (
            <button key={t} className={`chip${form.challenges.includes(t) ? ' on' : ''}`}
              onClick={() => toggleTopic(t)}>{t}</button>
          ))}
        </div>
      </div>

      <div className="row wrap" style={{ marginTop: 14, fontSize: 12.5 }}>
        <span style={{ fontWeight: 700, color: 'var(--ink2)' }}>My working hours (IST)</span>
        <select className="inp" style={{ width: 90, padding: '6px 8px' }} value={form.win[0]}
          onChange={e => patch({ win: [Number(e.target.value), form.win[1]] })}>
          {Array.from({ length: 24 }, (_, i) =>
            <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>)}
        </select>
        <span style={{ color: 'var(--muted)' }}>to</span>
        <select className="inp" style={{ width: 90, padding: '6px 8px' }} value={form.win[1]}
          onChange={e => patch({ win: [form.win[0], Number(e.target.value)] })}>
          {Array.from({ length: 24 }, (_, i) =>
            <option key={i} value={i + 1}>{String(i + 1).padStart(2, '0')}:00</option>)}
        </select>
        <div style={{ flex: 1 }}/>
        <button className="btn p" disabled={busy || !form.idea.trim()} onClick={run}>
          {busy ? 'Analysing…' : result ? 'Re-run matching' : 'Analyse & recommend'}
        </button>
      </div>
    </div>

    {busy && !result && <Spinner label="Analysing your brief…"/>}
    {result && <Results result={result}/>}
  </>;
}

function Results({ result }) {
  const { analysis, ranked, brief } = result;
  return <>
    <Insight analysis={analysis}/>
    <div className="row wrap" style={{ margin: '18px 0 12px' }}>
      <h2 style={{ margin: 0 }}>Recommended mentors</h2>
      <span className="tag g">{brief.domain}</span>
      <span className="tag">{brief.stage}</span>
      <span className="tag">{brief.geo}</span>
      <div style={{ flex: 1 }}/>
      {!!ranked.length && <span className="help" style={{ marginTop: 0 }}>Click a card for the full profile</span>}
    </div>
    {ranked.length
      ? <div className="grid g2">{ranked.map((r, i) => <MatchCard key={r.mentorId} r={r} rank={i + 1}/>)}</div>
      : <Empty icon="🔍">
          No mentors are available yet.
          <div className="help" style={{ maxWidth: 420, margin: '8px auto 0' }}>
            Your brief is saved. Add mentors via <code>POST /api/mentors</code> and the ranked
            shortlist appears here.
          </div>
        </Empty>}
  </>;
}

function Insight({ analysis }) {
  if (!analysis) return null;
  const inferred = Object.entries(analysis.inferred ?? {});
  const q = analysis.briefQuality ?? 0;
  const traction = Object.entries(analysis.traction ?? {});

  return (
    <div className="insight">
      <h3>Brief analysis</h3>
      <div className="qmeter">
        <span style={{ fontSize: 12, fontWeight: 700 }}>Brief quality</span>
        <span className="bar"><i style={{ width: `${q}%` }}/></span>
        <span className="v">{q}/100</span>
      </div>
      {analysis.notes?.length
        ? <ul className="notelist">{analysis.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        : <div className="help">Strong brief — the mentor has what they need to prepare.</div>}

      {!!inferred.length && <div style={{ marginTop: 12 }}>
        {inferred.map(([field, info]) => (
          <div className="infrow" key={field}>
            <span className="k">{field === 'challenges' ? 'topics' : field}</span>
            <b>{Array.isArray(info.value) ? info.value.join(', ') : info.value}</b>
            <span className="conf">{Math.round(info.confidence * 100)}% confident</span>
            {!!info.evidence?.length &&
              <span className="ev">matched “{info.evidence.join('”, “')}”</span>}
          </div>
        ))}
      </div>}

      {!!traction.length && <div className="infrow" style={{ marginTop: 10 }}>
        <span className="k">traction</span>
        {traction.map(([k, v]) =>
          <span className="tag" key={k}>{k.replace(/_/g, ' ')}: {Array.isArray(v) ? v.join(', ') : v}</span>)}
      </div>}
    </div>
  );
}

function MatchCard({ r, rank }) {
  const navigate = useNavigate();
  const m = r.mentor;
  return (
    <div className="card xcard" onClick={() => navigate(`/mentor/${m.id}`)}>
      <div className="stripe" style={{ background: 'var(--g600)' }}/>
      <div className="pad" style={{ position: 'relative' }}>
        <div className="rank">#{rank} MATCH</div>
        <div className="row" style={{ alignItems: 'flex-start', marginTop: 10 }}>
          <Portrait person={m} size={64}/>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 7 }}>
              <span className="ttl">{m.name}</span><Verified mentor={m}/>
            </div>
            <div className="meta">{m.occupation}</div>
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
              <Stars value={m.rating}/>
              <b style={{ fontSize: 12.5 }}>{m.rating.toFixed(1)}</b>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>({m.reviews})</span>
              <TierPill mentor={m}/>
            </div>
          </div>
          <div className="fit">
            <div className="n" style={{ color: 'var(--g600)' }}>{r.total}</div>
            <div className="l">FIT SCORE</div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          {r.parts.map(([label, v, max]) => (
            <div className="brkrow" key={label}>
              <span className="lb">{label}</span>
              <span className="track"><i style={{ width: `${(v / max) * 100}%` }}/></span>
              <span className="vl">{v}/{max}</span>
            </div>
          ))}
        </div>

        <div className="trust">
          <TBox n={`${m.completion}%`} label="COMPLETION"/>
          <TBox n={m.cancels12mo} label="CANCELS/12MO"/>
          <TBox n={`~${m.replyHrs}h`} label="REPLY TIME"/>
        </div>

        <div className="why">
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {r.why.slice(0, 4).map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>

        <div className="row" style={{ marginTop: 13 }}>
          <span className="cost"><span className="n">{r.credits}</span><span className="u">credits / 45 min</span></span>
          <div style={{ flex: 1 }}/>
          <span className="btn p">View full profile →</span>
        </div>
      </div>
    </div>
  );
}
