import { useState } from 'react';

import { Admin } from './pages/Admin';
import { Home } from './pages/Home';

type Route = 'home' | 'admin';

/* `embed=1` means this is inside the ValWithProof product shell, which already
   draws a header. Ours then becomes the second one on screen, so when embedded
   the brand bar is dropped and only the Recommend / Catalogue switch stays —
   that is this app's own navigation, not chrome, and dropping it would lose a
   page. Opened on its own port the flag is absent and the full header renders,
   exactly as built. */
const EMBED = new URLSearchParams(window.location.search).get('embed') === '1';

/**
 * Two screens, so a router library would be a dependency earning nothing.
 * The hash keeps the admin panel linkable and survives a refresh.
 */
export default function App(): JSX.Element {
  const [route, setRoute] = useState<Route>(
    () => (window.location.hash === '#admin' ? 'admin' : 'home'),
  );

  const go = (next: Route): void => {
    window.location.hash = next === 'admin' ? '#admin' : '';
    setRoute(next);
  };

  const tabs = (
    <nav className="flex items-center gap-1 text-sm">
      <button
        type="button"
        onClick={() => go('home')}
        className={`rounded-lg px-3 py-1.5 font-medium transition ${
          route === 'home' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        Recommend
      </button>
      <button
        type="button"
        onClick={() => go('admin')}
        className={`rounded-lg px-3 py-1.5 font-medium transition ${
          route === 'admin' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        Catalogue
      </button>
    </nav>
  );

  return (
    <div className={EMBED ? 'bg-slate-50' : 'min-h-screen bg-slate-50'}>
      {EMBED ? (
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">{tabs}</div>
      ) : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <button type="button" onClick={() => go('home')} className="text-left">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                ValWithProof
              </span>
              <span className="ml-2 text-xs text-slate-500">API Recommendation Engine</span>
            </button>
            {tabs}
          </div>
        </header>
      )}

      <main>{route === 'admin' ? <Admin /> : <Home />}</main>

      <footer className="mx-auto max-w-6xl px-4 py-10 text-center text-[11px] text-slate-400 sm:px-6 lg:px-8">
        Recommendations are drawn only from the vetted catalogue. The language model reads your idea
        and writes the explanations; it never chooses an API.
      </footer>
    </div>
  );
}
