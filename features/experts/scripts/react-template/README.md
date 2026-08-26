# ValwithProof — React front end

Generated from the vanilla app by `npm run export`. Same design system, same
API; the interface is React and routing is `react-router-dom`.

```bash
npm install
npm run dev      # http://localhost:5173
```

Keep the ValwithProof server running so `/api` resolves:

```bash
cd ..            # the project root
npm start        # http://127.0.0.1:3000
```

Vite proxies `/api` to that server. To point at a deployed one:

```bash
VITE_API_TARGET=https://api.example.com npm run build
```

## Layout

```
src/
  main.jsx            entry + router
  App.jsx             shell: top bar, tabs, outlet
  lib/api.js          fetch client, mirrors the server routes
  lib/useApi.js       useAppState / useAsync hooks
  lib/format.js       currency, time-zone and date helpers
  components/         Portrait, atoms, Toast
  views/              one component per route
  styles/app.css      design system, copied verbatim
```

## What lives where

Business rules — pricing tiers, escrow, the pitch unlock threshold — stay on
the server. This app renders what the API returns and never recomputes money.
