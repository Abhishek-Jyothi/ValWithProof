import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState } from '../lib/useApi.jsx';
import Portrait from '../components/Portrait.jsx';
import { Empty, ErrorBar, Spinner } from '../components/atoms.jsx';
import { useToast } from '../components/Toast.jsx';
import { inr, atOffset, upcomingDays, dateKey, DAY_NAMES } from '../lib/format.js';

export default function Mentor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { state, reload } = useAppState();

  const [mentor, setMentor] = useState(null);
  const [error, setError] = useState(null);
  const [picks, setPicks] = useState([]);
  const [topic, setTopic] = useState('');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api.mentor(id)
      .then(m => { if (alive) { setMentor(m); setTopic(m.expertise?.[0] ?? 'Advisory'); } })
      .catch(err => alive && setError(err));
    return () => { alive = false; };
  }, [id]);

  const hours = state.account.workingHours ?? [9, 22];
  const days = useMemo(() => upcomingDays(7), []);

  if (error) return <>
    <ErrorBar error={error}/>
    <Empty icon="🤷">
      Mentor not found.
      <div style={{ marginTop: 12 }}>
        <button className="btn p" onClick={() => navigate('/match')}>Back to matching</button>
      </div>
    </Empty>
  </>;
  if (!mentor) return <Spinner label="Loading profile…"/>;

  const credits = mentor.tier.credits;
  const short = state.wallet.balance < credits;
  const maxOptions = state.config.rules.maxTimeOptions;

  const toggleSlot = key => setPicks(p => {
    if (p.includes(key)) return p.filter(x => x !== key);
    if (p.length >= maxOptions) { toast(`Offer at most ${maxOptions} times`); return p; }
    return [...p, key];
  });

  const comfy = h => {
    const local = ((h + (state.account.tzOff ?? 5.5)) % 24 + 24) % 24;
    return local >= hours[0] && local < hours[1];
  };

  const book = async () => {
    setBusy(true);
    try {
      const options = picks.map(k => {
        const [date, h] = k.split('|');
        return { date, utcHour: Number(h) };
      });
      const booking = await api.book({ mentorId: mentor.id, topic, goal, options });
      await reload();
      toast(`Request sent · ${booking.credits} credits held in escrow`);
      navigate('/meetings');
    } catch (err) { toast(err.message); setBusy(false); }
  };

  const hasSlots = Object.values(mentor.avail ?? {}).some(h => h.length);

  return <>
    <div className="crumb">
      <button onClick={() => navigate('/match')}>Mentors</button>
      <span>/</span>
      <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{mentor.name}</span>
      <div style={{ flex: 1 }}/>
      <button className="btn sm" onClick={() => navigate('/match')}>← Back</button>
    </div>

    <div className="hero">
      <Portrait person={mentor} size={124} ring/>
      <div style={{ flex: 1, minWidth: 260 }}>
        <div className="row wrap" style={{ gap: 8, marginBottom: 7 }}>
          <HeroTag>◆ Business mentor</HeroTag>
          <HeroTag>✓ ID · LinkedIn · Company verified</HeroTag>
        </div>
        <h1>{mentor.name}</h1>
        <div className="role">{mentor.occupation} · {mentor.company}</div>
        <div className="kv">
          <KV big={`${mentor.rating.toFixed(1)}★`} small={`${mentor.reviews} REVIEWS`}/>
          <KV big={`${mentor.years} yrs`} small="EXPERIENCE"/>
          <KV big={mentor.sessions} small="MEETINGS"/>
          <KV big={`${mentor.completion}%`} small="COMPLETION"/>
          <KV big={`${credits} cr`} small={`${mentor.tier.tier.toUpperCase()} TIER`}/>
        </div>
      </div>
    </div>

    <div className="grid" style={{ gridTemplateColumns: '1.45fr 1fr', marginTop: 16, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        <div className="card pad">
          <h2>About</h2>
          <p style={{ fontSize: 13.5, marginTop: 8 }}>{mentor.bio}</p>
          <div className="divider" style={{ margin: '14px 0' }}/>
          <h3>Advisory areas</h3>
          <div className="row wrap" style={{ gap: 6 }}>
            {(mentor.expertise ?? []).map(e => <span className="tag g" key={e}>{e}</span>)}
          </div>
          <h3 style={{ marginTop: 14 }}>Domains</h3>
          <div className="row wrap" style={{ gap: 6 }}>
            {(mentor.domains ?? []).map(d => <span className="tag" key={d}>{d}</span>)}
          </div>
          <h3 style={{ marginTop: 14 }}>Works with</h3>
          <div className="row wrap" style={{ gap: 6 }}>
            {(mentor.stages ?? []).map(s => <span className="tag" key={s}>{s}</span>)}
          </div>
        </div>

        {!!mentor.wins?.length && <div className="card pad">
          <h2>Proof of impact</h2>
          <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--ink2)' }}>
            {mentor.wins.map((w, i) => <li key={i} style={{ marginBottom: 7 }}>{w}</li>)}
          </ul>
        </div>}

        {!!mentor.career?.length && <div className="card pad">
          <h2>Career history</h2>
          <table style={{ marginTop: 9 }}><tbody>
            {mentor.career.map(([yr, co, role], i) => (
              <tr key={i}>
                <td style={{ width: 110, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{yr}</td>
                <td><b>{co}</b><div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{role}</div></td>
              </tr>
            ))}
          </tbody></table>
        </div>}

        {!!mentor.quotes?.length && <div className="card pad">
          <h2>What founders said</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
            {mentor.quotes.map(([q, who], i) => (
              <div key={i} style={{ background: 'var(--g50)', border: '1px solid var(--line2)',
                borderRadius: 11, padding: '12px 14px' }}>
                <div style={{ fontSize: 13, fontStyle: 'italic' }}>“{q}”</div>
                <div className="help" style={{ marginTop: 5 }}>— {who}</div>
              </div>
            ))}
          </div>
        </div>}

        <div className="card pad">
          <h2>Pick a time</h2>
          <p className="help" style={{ marginBottom: 12 }}>
            Your time (IST) on top, {mentor.name.split(' ')[0]}'s local time below. Green sits inside both
            working windows. Offer up to {maxOptions} — they confirm one.
          </p>
          {hasSlots ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 6 }}>
              {days.map(d => {
                const k = dateKey(d);
                const slots = mentor.avail?.[k] ?? [];
                return (
                  <div className="daycol" key={k}>
                    <div className="dayhd">{DAY_NAMES[d.getUTCDay()]}<br/>{d.getUTCDate()}</div>
                    {!slots.length && <div style={{ fontSize: 10.5, color: '#b5c8bd',
                      textAlign: 'center', padding: '8px 0' }}>—</div>}
                    {slots.map(h => {
                      const key = `${k}|${h}`;
                      const mine = atOffset(h, state.account.tzOff ?? 5.5);
                      const theirs = atOffset(h, mentor.tzOff ?? 0);
                      const picked = picks.includes(key);
                      return (
                        <button key={h} onClick={() => toggleSlot(key)}
                          className={`slot${picked ? ' pick' : comfy(h) ? ' green' : ''}`}>
                          {mine.t}{mine.day ? (mine.day > 0 ? ' +1' : ' -1') : ''}
                          <small>{theirs.t} theirs</small>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : <div className="help">No availability published for the next seven days.</div>}

          <div className="legend">
            <span><i className="dot" style={{ background: '#bbe2cb' }}/>Good for both</span>
            <span><i className="dot" style={{ background: '#fff', border: '1px solid var(--line)' }}/>Outside your hours</span>
            <span><i className="dot" style={{ background: 'var(--g600)' }}/>Selected ({picks.length}/{maxOptions})</span>
          </div>

          <div className="divider" style={{ margin: '16px 0' }}/>
          <label className="f">Meeting topic</label>
          <select className="inp" value={topic} onChange={e => setTopic(e.target.value)}>
            {(mentor.expertise ?? []).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <div style={{ marginTop: 12 }}>
            <label className="f">What do you want out of this meeting?</label>
            <textarea className="inp" value={goal} onChange={e => setGoal(e.target.value)}
              placeholder="The idea, the proof you have, and the decision you are stuck on."/>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 74 }}>
        <div className="card">
          <div className="pad">
            <div className="row">
              <span className="tier" style={{ background: mentor.tier.color }}>
                {mentor.tier.tier} · {credits} cr</span>
              {mentor.bumped && <span className="tag g">+1 tier · revenue</span>}
            </div>
            <div className="row" style={{ marginTop: 11, alignItems: 'baseline' }}>
              <span style={{ fontSize: 31, fontWeight: 800, letterSpacing: '-1.2px' }}>{credits}</span>
              <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 700 }}>
                credits · 45 min video</span>
            </div>
            <div className="help">
              ≈ {inr(credits * state.config.rules.creditInr)} · you have {state.wallet.balance} credits
            </div>
            <div className="divider" style={{ margin: '13px 0' }}/>
            <div style={{ fontSize: 12.5, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {[['📹', '45 minutes on Google Meet — link created instantly'],
                ['💬', 'Direct messages with your mentor, before and after'],
                ['🔒', 'Credits held in escrow until it happens'],
                ['🔁', 'Full refund if they cancel or no-show']].map(([icon, text]) => (
                <div className="row" key={text} style={{ gap: 8, alignItems: 'flex-start' }}>
                  <span>{icon}</span><span style={{ color: 'var(--ink2)' }}>{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="buybar">
            <div style={{ flex: 1, fontSize: 12, color: 'var(--muted)' }}>
              {picks.length
                ? <b style={{ color: 'var(--ink)' }}>{picks.length} time option{picks.length > 1 ? 's' : ''} selected</b>
                : 'Select at least one time above'}
            </div>
            <button className="btn p" disabled={!picks.length || !goal.trim() || short || busy} onClick={book}>
              {busy ? 'Requesting…' : 'Request meeting'}
            </button>
          </div>
          {short && <div className="pad" style={{ paddingTop: 0 }}>
            <div className="banner warn" style={{ marginBottom: 0 }}>
              <span>⚠️</span>
              <div>
                <b>Not enough credits.</b> You need {credits} and have {state.wallet.balance}.
                <button className="btn sm" style={{ marginLeft: 8 }}
                  onClick={() => navigate('/credits')}>Buy credits</button>
              </div>
            </div>
          </div>}
        </div>

        <div className="card pad">
          <h3>Verification</h3>
          {[['Government ID', mentor.idVerified], ['LinkedIn profile', mentor.linkedinVerified],
            ['Company & role', mentor.companyVerified], ['Company revenue', mentor.revenueVerified]]
            .map(([label, ok]) => (
            <div className="row" key={label} style={{ padding: '7px 0', borderBottom: '1px solid var(--line2)' }}>
              <span style={{ color: ok ? 'var(--g600)' : '#bcccc3', fontWeight: 800 }}>{ok ? '✓' : '○'}</span>
              <span style={{ flex: 1, fontSize: 12.5 }}>{label}</span>
              <span className={`tag ${ok ? 'g' : 'w'}`}>{ok ? 'Verified' : 'Pending'}</span>
            </div>
          ))}
          <div className="trust" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
            <div className="tbox"><div className="n">{mentor.onTime}%</div><div className="l">ON TIME</div></div>
            <div className="tbox"><div className="n">{mentor.cancels12mo}</div><div className="l">CANCELS/12MO</div></div>
            <div className="tbox"><div className="n">~{mentor.replyHrs}h</div><div className="l">REPLY TIME</div></div>
            <div className="tbox"><div className="n">{mentor.references ?? 0}</div><div className="l">REFERENCES</div></div>
          </div>
        </div>

        <div className="card pad">
          <h3>Contact & profile</h3>
          <table><tbody>
            {[['LinkedIn', mentor.linkedin], ['Website', mentor.website || '—'],
              ['Company', mentor.company], ['Experience band', mentor.band],
              ['Time zone', mentor.tz], ['Languages', (mentor.langs ?? []).join(', ')]]
              .map(([k, v]) => (
              <tr key={k}>
                <td style={{ color: 'var(--muted)', width: 104 }}>{k}</td>
                <td className="tright" style={{ fontWeight: 600 }}>{v}</td>
              </tr>
            ))}
          </tbody></table>
          <div className="help" style={{ marginTop: 9 }}>
            Email and phone are shared once a meeting is confirmed.
          </div>
        </div>
      </div>
    </div>
  </>;
}

const HeroTag = ({ children }) => (
  <span className="tag" style={{ background: 'rgba(255,255,255,.16)', color: '#fff', borderColor: 'transparent' }}>
    {children}
  </span>
);
const KV = ({ big, small }) => <div><b>{big}</b><span>{small}</span></div>;
