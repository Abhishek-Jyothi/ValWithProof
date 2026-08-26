import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { AppStateProvider, useAppState } from './lib/useApi.jsx';
import { ToastProvider } from './components/Toast.jsx';
import Support from './components/Support.jsx';

const TABS = [
  ['match', 'Find a mentor', '/match'],
  ['meetings', 'My meetings', '/meetings'],
  ['messages', 'Messages', '/messages'],
  ['credits', 'Credits', '/credits'],
  ['pitch', 'Investor pitch', '/pitch']
];

export default function App() {
  return (
    <ToastProvider>
      <AppStateProvider>
        <Shell/>
      </AppStateProvider>
    </ToastProvider>
  );
}

function Shell() {
  const { state, loading, error, reload } = useAppState();
  const navigate = useNavigate();

  if (loading) return <div className="loading"><span className="spin"/> Loading your workspace…</div>;
  if (error) return (
    <div className="app" style={{ paddingTop: 40 }}>
      <div className="errbar">
        <span>⚠️</span>
        <div style={{ flex: 1 }}>
          <b>{error.status === 0 ? 'Cannot reach the server' : 'Something went wrong'}</b>
          <div style={{ marginTop: 3 }}>{error.message}</div>
          <div className="help">Is the API running? <code>npm start</code> in the project root.</div>
        </div>
        <button className="btn sm" onClick={reload}>Retry</button>
      </div>
    </div>
  );

  const { account, wallet } = state;

  return <>
    <header className="topbar"><div className="topbar-in">
      <button className="logo" onClick={() => navigate('/match')}>
        <span className="mark">V</span>
        <span>ValwithProof<small>MENTOR CONNECT</small></span>
      </button>
      <div className="spacer"/>
      <div className="wallet">
        ◆ {wallet.balance} credits
        {wallet.held > 0 && <span style={{ fontWeight: 600, opacity: .72 }}> · {wallet.held} held</span>}
      </div>
      <button className="btn sm" onClick={() => navigate('/credits')}>Buy credits</button>
      <div className="whoami"><b>{account.name}</b>{account.company}</div>
    </div></header>

    <nav className="app"><Tabs/></nav>
    <main className="app"><Outlet/></main>
    <Support/>
  </>;
}

function Tabs() {
  const { state } = useAppState();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const live = state.bookings.filter(b => ['pending', 'confirmed'].includes(b.status)).length;
  const unread = state.threads.reduce((n, t) => n + (t.unread ?? 0), 0);
  const active = pathname.startsWith('/mentor') ? '/match' : `/${pathname.split('/')[1]}`;

  const badge = key => {
    if (key === 'meetings' && live) return <span className="count">{live}</span>;
    if (key === 'messages' && unread) return <span className="count">{unread}</span>;
    if (key === 'credits') return <span className="count">{state.wallet.balance}</span>;
    if (key === 'pitch' && !state.unlocked) return <span className="lockic">🔒</span>;
    if (key === 'pitch' && state.pitches.length) return <span className="count">{state.pitches.length}</span>;
    return null;
  };

  return (
    <div className="tabs">
      {TABS.map(([key, label, href]) => (
        <button key={key} className={active === href ? 'on' : ''} onClick={() => navigate(href)}>
          {label}{badge(key)}
        </button>
      ))}
    </div>
  );
}
