import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState, useAction } from '../lib/useApi.jsx';
import { useToast } from '../components/Toast.jsx';
import { inr } from '../lib/format.js';

export default function Pitch() {
  const { state } = useAppState();
  const navigate = useNavigate();
  const { wallet, config, unlocked, pitches } = state;
  const { rules, packs } = config;

  if (!unlocked) {
    const pct = Math.min(100, wallet.purchased / rules.pitchUnlock * 100);
    const unlockPack = packs.find(p => p.unlock);
    return <>
      <h1>Investor Pitch</h1>
      <p className="sub">Register your idea and put it in front of verified investors.</p>
      <div className="lockwrap">
        <div className="blur"><Dashboard preview/></div>
        <div className="lockover">
          <div className="lockcard">
            <div className="ic">🔒</div>
            <h2 style={{ fontSize: 18 }}>Investor Pitch is locked</h2>
            <p className="help" style={{ fontSize: 13 }}>
              Unlock the pitch register by purchasing <b>{rules.pitchUnlock} credits</b>. This keeps the
              investor feed to founders who are seriously engaged with the platform.
            </p>
            <div className="prog"><i style={{ width: `${pct}%` }}/></div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="help" style={{ marginTop: 0 }}><b>{wallet.purchased}</b> purchased</span>
              <span className="help" style={{ marginTop: 0 }}>{rules.pitchUnlock} needed</span>
            </div>
            <div className="row" style={{ marginTop: 16, justifyContent: 'center' }}>
              <button className="btn p lg" onClick={() => navigate('/credits')}>
                Buy the {rules.pitchUnlock}-credit pack — {inr(unlockPack?.price ?? 0)}
              </button>
            </div>
            <div className="help" style={{ marginTop: 11 }}>
              Credits are not consumed by unlocking. You still spend them on meetings.
            </div>
          </div>
        </div>
      </div>
    </>;
  }

  return <Dashboard pitches={pitches}/>;
}

function Dashboard({ preview, pitches = [] }) {
  const [showForm, setShowForm] = useState(false);

  return <>
    {!preview && <>
      <h1>Investor Pitch <span className="tag g" style={{ verticalAlign: 5 }}>Unlocked</span></h1>
      <p className="sub">
        Register your idea, attach your validation report, and it goes to matched investors.
        Your contact details stay hidden until you approve a meeting.
      </p>
    </>}

    <div className="grid g3" style={{ marginBottom: 18 }}>
      <Stat n={pitches.length} label="Your pitches" detail="registered"/>
      <Stat n="4 days" label="Avg. first response" detail="across the platform"/>
      <Stat n="74/100" label="Proof score" detail="attached to every pitch"/>
    </div>

    <div className="row" style={{ marginBottom: 11 }}>
      <h2 style={{ margin: 0 }}>Register a pitch</h2>
      <div style={{ flex: 1 }}/>
      {!showForm && !preview &&
        <button className="btn p" onClick={() => setShowForm(true)}>+ New pitch</button>}
    </div>

    {showForm && <PitchForm onDone={() => setShowForm(false)}/>}

    {!showForm && !pitches.length && (
      <div className="card empty">
        <span className="ico">🚀</span>No pitch registered yet.
        {!preview && <div style={{ marginTop: 12 }}>
          <button className="btn p" onClick={() => setShowForm(true)}>Register your idea</button>
        </div>}
      </div>
    )}

    {!showForm && !!pitches.length && (
      <div className="card" style={{ marginBottom: 20 }}>
        {pitches.map(p => <PitchRow key={p.id} pitch={p}/>)}
      </div>
    )}
  </>;
}

function PitchForm({ onDone }) {
  const { state } = useAppState();
  const { taxonomy, rules } = state.config;
  const toast = useToast();
  const { busy, run } = useAction();

  const [f, setF] = useState({
    name: state.account.company ?? '', line1: '', line2: '',
    stage: taxonomy.stages[2], sector: taxonomy.domains[0],
    ask: '$250k', equity: '8', customers: '3', mrr: '₹7,200', geo: 'India'
  });
  const [file, setFile] = useState(null);

  const patch = p => setF(x => ({ ...x, ...p }));
  const strip = v => v.replace(/[\r\n]/g, '').slice(0, rules.ideaLineMax);
  const ready = f.name.trim() && f.line1.trim() && f.line2.trim() && file && !file.err;

  const pick = e => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (!/\.pdf$/i.test(picked.name)) return setFile({ err: 'Only PDF files are accepted.' });
    if (picked.size > 15 * 1024 * 1024) return setFile({ err: 'File must be under 15 MB.' });
    setFile({ name: picked.name, size: `${(picked.size / 1024 / 1024).toFixed(1)} MB` });
  };

  const submit = () => run(() => api.addPitch({ ...f, file }), () => {
    toast('Pitch registered and sent to matched investors');
    onDone();
  }).catch(err => toast(err.message));

  const Field = ({ label, field, options }) => (
    <div>
      <label className="f">{label}</label>
      {options
        ? <select className="inp" value={f[field]} onChange={e => patch({ [field]: e.target.value })}>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        : <input className="inp" value={f[field]} onChange={e => patch({ [field]: e.target.value })}/>}
    </div>
  );

  return (
    <div className="card pad" style={{ marginBottom: 20 }}>
      <h2>Register your idea</h2>
      <p className="help" style={{ marginBottom: 15 }}>
        Investors see this card, your two-line description and your uploaded report.
      </p>

      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Product / startup name" field="name"/>
        <Field label="Stage" field="stage" options={taxonomy.stages}/>
      </div>

      <div style={{ marginTop: 15 }}>
        <label className="f">Describe the idea — exactly two lines</label>
        <input className="inp" style={{ marginTop: 5 }} value={f.line1}
          placeholder="Line 1 — what it does and who it's for."
          onChange={e => patch({ line1: strip(e.target.value) })}/>
        <div className="row"><div style={{ flex: 1 }}/>
          <span className="help" style={{ marginTop: 2,
            color: f.line1.length >= rules.ideaLineMax ? 'var(--warn)' : 'var(--muted)' }}>
            {f.line1.length}/{rules.ideaLineMax}</span></div>
        <input className="inp" style={{ marginTop: 4 }} value={f.line2}
          placeholder="Line 2 — the proof it works and what you're raising for."
          onChange={e => patch({ line2: strip(e.target.value) })}/>
        <div className="row"><div style={{ flex: 1 }}/>
          <span className="help" style={{ marginTop: 2,
            color: f.line2.length >= rules.ideaLineMax ? 'var(--warn)' : 'var(--muted)' }}>
            {f.line2.length}/{rules.ideaLineMax}</span></div>
        <div className="help">Two lines only — {rules.ideaLineMax} characters each.</div>
      </div>

      <div style={{ marginTop: 15 }}>
        <label className="f">Validation / pitch report (PDF)</label>
        {file && !file.err ? (
          <div className="drop has"><div className="filerow">
            <span className="pdfic">PDF</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{file.name}</div>
              <div className="help" style={{ marginTop: 1 }}>{file.size} · uploaded · scanned ✓</div>
            </div>
            <button className="btn sm dg" onClick={() => setFile(null)}>Remove</button>
          </div></div>
        ) : <>
          <label className="drop" style={{ display: 'block', cursor: 'pointer' }}>
            <input type="file" accept="application/pdf,.pdf" onChange={pick} style={{ display: 'none' }}/>
            <div style={{ fontSize: 26 }}>📄</div>
            <div style={{ fontWeight: 700, fontSize: 13, marginTop: 6 }}>Click to upload your report</div>
            <div className="help">PDF only · up to 15 MB</div>
          </label>
          {file?.err && <div className="help" style={{ color: 'var(--danger)', fontWeight: 600 }}>{file.err}</div>}
        </>}
      </div>

      <div className="grid g4" style={{ gap: 12, marginTop: 15 }}>
        <Field label="Sector" field="sector" options={taxonomy.domains}/>
        <Field label="Raising" field="ask"/>
        <Field label="Equity offered %" field="equity"/>
        <Field label="Current MRR" field="mrr"/>
      </div>
      <div className="grid g2" style={{ gap: 12, marginTop: 12 }}>
        <Field label="Paying customers" field="customers"/>
        <Field label="Primary market" field="geo" options={taxonomy.geos}/>
      </div>

      <div className="row" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onDone}>Cancel</button>
        <button className="btn p" disabled={!ready || busy} onClick={submit}>Register pitch</button>
      </div>
    </div>
  );
}

const PitchRow = ({ pitch: p }) => (
  <div className="item" style={{ alignItems: 'flex-start' }}>
    <div className="grow">
      <div className="row wrap" style={{ gap: 8 }}>
        <span className="ttl">{p.name}</span>
        <span className="tag g">{p.stage}</span>
        <span className="tag">{p.sector}</span>
      </div>
      <div style={{ fontSize: 12.5, marginTop: 5, color: 'var(--ink2)' }}>
        {p.line1}<br/>{p.line2}
      </div>
      <div className="meta" style={{ marginTop: 5 }}>
        Raising <b>{p.ask}</b> for {p.equity}% · {p.customers} paying · {p.mrr} MRR
      </div>
      {p.file?.name && <div className="row" style={{ marginTop: 9, gap: 9 }}>
        <span className="pdfic">PDF</span>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{p.file.name}</div>
          <div className="help" style={{ marginTop: 1 }}>{p.file.size} · attached to every investor view</div>
        </div>
      </div>}
      <div className="pipe">
        {['Registered', 'In review', 'Shortlisted', 'Meeting'].map((s, i) => (
          <span key={s}>
            {i > 0 && <span className="arrow"> › </span>}
            <span className={`step ${i === 0 ? 'done' : i === 1 ? 'cur' : ''}`}>{s}</span>
          </span>
        ))}
      </div>
    </div>
  </div>
);

const Stat = ({ n, label, detail }) => (
  <div className="card stat">
    <div className="n">{n}</div><div className="l">{label}</div>
    <div className="d" style={{ color: 'var(--muted)' }}>{detail}</div>
  </div>
);
