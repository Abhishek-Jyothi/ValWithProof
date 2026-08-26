import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState, useAction } from '../lib/useApi.jsx';
import { useToast } from '../components/Toast.jsx';
import { inr } from '../lib/format.js';

export default function Credits() {
  const { state } = useAppState();
  const { wallet, config, mentors, unlocked } = state;
  const { rules, bands, packs } = config;
  const toGo = Math.max(0, rules.pitchUnlock - wallet.purchased);

  return <>
    <h1>Credits</h1>
    <p className="sub">Pay as you go. Credits are held in escrow when you request a meeting and released
      only after it happens.</p>

    <div className="grid g4" style={{ marginBottom: 18 }}>
      <Stat n={wallet.balance} label="Available"/>
      <Stat n={wallet.held} label="Held in escrow"/>
      <Stat n={wallet.purchased} label="Purchased all-time"
        detail={unlocked ? 'Investor Pitch unlocked' : `${toGo} to unlock pitch`} good={unlocked}/>
      <Stat n={inr(rules.creditInr)} label="List price per credit"/>
    </div>

    {!unlocked && <div className="card pad" style={{ marginBottom: 18 }}>
      <div className="row">
        <span style={{ fontSize: 19 }}>🔒</span>
        <div style={{ flex: 1 }}>
          <b style={{ fontSize: 13.5 }}>Investor Pitch unlocks at {rules.pitchUnlock} purchased credits</b>
          <div className="help">You've purchased {wallet.purchased}. {toGo} to go.</div>
        </div>
      </div>
      <div className="prog">
        <i style={{ width: `${Math.min(100, wallet.purchased / rules.pitchUnlock * 100)}%` }}/>
      </div>
      <div className="row">
        <span className="help" style={{ marginTop: 0 }}>{wallet.purchased} / {rules.pitchUnlock}</span>
        <div style={{ flex: 1 }}/>
        <span className="help" style={{ marginTop: 0 }}>The 100-credit pack unlocks it instantly</span>
      </div>
    </div>}

    <h2 style={{ marginBottom: 11 }}>Buy credits</h2>
    <div className="grid g3" style={{ marginBottom: 22 }}>
      {packs.map(p => <Pack key={p.id} pack={p} rules={rules} unlocked={unlocked}/>)}
    </div>

    <h2 style={{ marginBottom: 11 }}>What credits buy</h2>
    <div className="card" style={{ marginBottom: 22 }}>
      <table>
        <thead><tr>
          <th>Tier</th><th>Experience</th>
          <th className="tright">Credits / 45 min</th><th className="tright">Cost</th>
          <th className="tright">Mentors available</th>
        </tr></thead>
        <tbody>
          {bands.map(b => (
            <tr key={b.tier}>
              <td><span className="tier" style={{ background: b.color }}>{b.tier}</span></td>
              <td style={{ color: 'var(--muted)' }}>{b.k}</td>
              <td className="tright"><b>{b.credits}</b></td>
              <td className="tright">{inr(b.credits * rules.creditInr)}</td>
              <td className="tright">{mentors.filter(m => m.tier?.tier === b.tier).length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <h2 style={{ marginBottom: 11 }}>Transaction history</h2>
    <div className="card">
      {wallet.ledger.length ? wallet.ledger.map(l => (
        <div className="item" key={l.id}>
          <div className="grow">
            <div className="ttl" style={{ fontWeight: 600 }}>{l.t}</div>
            <div className="meta">{l.when}</div>
          </div>
          <span className="tag">{l.kind}</span>
          <b style={{ color: l.amt > 0 ? 'var(--g600)' : 'var(--ink)', minWidth: 44, textAlign: 'right' }}>
            {l.amt > 0 ? '+' : ''}{l.amt}
          </b>
        </div>
      )) : <div className="empty"><span className="ico">🧾</span>No transactions yet.</div>}
    </div>
  </>;
}

function Pack({ pack: p, rules, unlocked }) {
  const toast = useToast();
  const { busy, run } = useAction();
  const perCredit = p.price / p.credits;

  const buy = () => run(() => api.purchase(p.id), w => {
    toast(w.unlocked && !unlocked
      ? `${p.credits} credits added — Investor Pitch unlocked 🔓`
      : `${p.credits} credits added`);
  }).catch(err => toast(err.message));

  return (
    <div className={`pack ${p.unlock ? 'unlock' : p.best ? 'best' : ''}`}>
      {p.best && <span className="rib">BEST VALUE</span>}
      {p.unlock && <span className="rib gold">UNLOCKS INVESTOR PITCH</span>}
      <div className="cr">{p.credits}</div>
      <div className="help" style={{ marginTop: 0 }}>credits</div>
      <div className="pr">{inr(p.price)}</div>
      <div className="sv">
        {inr(perCredit)} per credit
        {perCredit < rules.creditInr && ` · save ${Math.round((1 - perCredit / rules.creditInr) * 100)}%`}
      </div>
      {p.unlock && <div className="help" style={{ marginTop: 8, color: 'var(--warn)', fontWeight: 700 }}>
        🔓 Instantly opens the Investor Pitch dashboard</div>}
      <button className="btn p blk" disabled={busy} onClick={buy}
        style={{ marginTop: 13, background: p.unlock ? 'var(--gold)' : undefined,
                 borderColor: p.unlock ? 'var(--gold)' : undefined }}>
        {busy ? 'Purchasing…' : 'Buy pack'}
      </button>
    </div>
  );
}

const Stat = ({ n, label, detail, good }) => (
  <div className="card stat">
    <div className="n" style={{ fontSize: 29 }}>{n}</div>
    <div className="l">{label}</div>
    {detail && <div className={`d ${good ? 'up' : ''}`}>{detail}</div>}
  </div>
);
