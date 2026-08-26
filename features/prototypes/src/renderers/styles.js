/**
 * One stylesheet shared by both renderers, written entirely against the theme
 * CSS variables emitted by ThemeEngine. Swapping a theme restyles everything.
 */
export const BASE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#0e1116;color:#e7ebf2;font-family:'Inter',system-ui,sans-serif}
.pg-shell{display:grid;grid-template-columns:260px 1fr;min-height:100vh}
.pg-explorer{background:#12161d;border-right:1px solid #232a35;padding:20px 16px;overflow:auto}
.pg-explorer h1{font-size:15px;margin:0 0 4px}
.pg-explorer p{font-size:12px;color:#8b95a5;margin:0 0 16px}
.pg-explorer h2{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#7b869a;margin:18px 0 6px}
.pg-explorer a{display:block;padding:6px 8px;border-radius:6px;font-size:13px;color:#c3ccda;text-decoration:none;cursor:pointer}
.pg-explorer a:hover{background:#1b212b}
.pg-explorer a.pg-active{background:var(--pg-color-accent);color:var(--pg-color-accent-text)}
.pg-stage{padding:24px 28px 64px;overflow:auto}
.pg-stagebar{display:flex;gap:12px;align-items:center;margin-bottom:16px;flex-wrap:wrap}
.pg-stagebar h2{margin:0;font-size:16px}
.pg-stagebar small{color:#8b95a5}
.pg-toggle{margin-left:auto;display:flex;gap:6px}
.pg-toggle button{background:#1b212b;color:#c3ccda;border:1px solid #2a3140;border-radius:999px;padding:5px 12px;font-size:12px;cursor:pointer}
.pg-toggle button.pg-on{background:var(--pg-color-accent);color:var(--pg-color-accent-text);border-color:transparent}
.pg-frame{background:var(--pg-color-bg);color:var(--pg-color-text);border-radius:14px;overflow:hidden;border:1px solid #2a3140;font-family:var(--pg-font-body);max-width:var(--pg-space-content-max,1180px)}
.pg-frame.pg-mobile{max-width:390px}
.pg-screen{display:flex;min-height:560px}
.pg-has-sidebar .pg-canvas{flex:1}
.pg-canvas{flex:1;padding:20px;display:flex;flex-direction:column;gap:16px;min-width:0}
.pg-sidebar{width:210px;background:var(--pg-color-surface-alt);padding:18px 12px;display:flex;flex-direction:column;gap:2px;border-right:1px solid var(--pg-color-border)}
.pg-sidebar a{font-size:13px;padding:7px 10px;border-radius:var(--pg-shape-radius);color:var(--pg-color-muted);text-decoration:none}
.pg-sidebar a.pg-on{background:var(--pg-color-accent);color:var(--pg-color-accent-text)}
.pg-navgroup{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--pg-color-muted);margin:12px 0 4px 10px}
.pg-tabbar{position:sticky;bottom:0;display:flex;justify-content:space-around;padding:10px;background:var(--pg-color-surface);border-top:1px solid var(--pg-color-border);font-size:11px;color:var(--pg-color-muted)}
.pg-tabbar .pg-on{color:var(--pg-color-accent);font-weight:600}
.pg-region{display:flex;flex-direction:column;gap:14px;min-width:0}
.pg-cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
.pg-cols-left{grid-template-columns:280px minmax(0,1fr)}
.pg-cols-left .pg-region-aside{order:-1}
.pg-region-aside{background:var(--pg-color-surface-alt);border-radius:var(--pg-shape-radius-large);padding:14px}
.pg-mobile .pg-screen{flex-direction:column}
.pg-mobile .pg-grid{grid-template-columns:1fr 1fr!important}
.pg-brand{font-family:var(--pg-font-display);font-weight:700;font-size:15px;color:var(--pg-color-text)}
h1{font-family:var(--pg-font-display);font-weight:var(--pg-type-display-weight,700);letter-spacing:var(--pg-type-tracking,-0.02em);font-size:calc(34px*var(--pg-type-scale));line-height:1.1;margin:0 0 10px}
h2{font-family:var(--pg-font-display);font-weight:var(--pg-type-display-weight,700);letter-spacing:var(--pg-type-tracking,-0.02em);font-size:calc(21px*var(--pg-type-scale));margin:0}
h3{font-family:var(--pg-font-display);font-weight:var(--pg-type-display-weight,700);letter-spacing:var(--pg-type-tracking,-0.01em);font-size:calc(17px*var(--pg-type-scale));margin:0 0 10px}
h4{font-size:13px;margin:0 0 8px;color:var(--pg-color-muted);text-transform:uppercase;letter-spacing:.06em}
.pg-sub{color:var(--pg-color-muted);margin:0 0 14px;font-size:14px}
.pg-muted{color:var(--pg-color-muted);font-size:12px}
/* Sample content — the sub-line and price on a card, and the status on a row.
   Quiet on purpose: real content should read as content, and a placeholder
   that shouts is the thing people notice instead of the product. */
.pg-cardsub{color:var(--pg-color-muted);font-size:12px;line-height:1.35}
.pg-cardprice{font-weight:700;font-size:13.5px;color:var(--pg-color-text)}
.pg-rowmeta{color:var(--pg-color-muted);font-size:11.5px;font-weight:600;white-space:nowrap}
.pg-nav{display:flex;align-items:center;gap:16px;padding:12px 4px;border-bottom:1px solid var(--pg-color-border)}
.pg-nav-links{display:flex;gap:14px;font-size:13px}
.pg-nav-links a{color:var(--pg-color-muted);text-decoration:none}
.pg-nav-actions{margin-left:auto;display:flex;gap:8px}
.pg-footer{display:flex;justify-content:space-between;gap:12px;padding:18px 4px;border-top:1px solid var(--pg-color-border);font-size:12px;color:var(--pg-color-muted)}
.pg-footer a{color:var(--pg-color-muted);margin-left:12px;text-decoration:none}
.pg-btn{border:1px solid var(--pg-color-border);background:transparent;color:var(--pg-color-text);border-radius:var(--pg-shape-radius-cta,999px);padding:8px 16px;font-size:13px;cursor:default;font-family:inherit}
.pg-btn-primary{background:var(--pg-shape-cta-background,var(--pg-color-accent));color:var(--pg-shape-cta-color,var(--pg-color-accent-text));border:var(--pg-shape-cta-border,1px solid transparent);box-shadow:var(--pg-shape-cta-shadow,none);font-weight:var(--pg-shape-cta-weight,600)}
.pg-btn-chip{padding:5px 12px;font-size:12px;background:var(--pg-color-surface-alt)}
.pg-btnrow{display:flex;gap:8px;flex-wrap:wrap}
.pg-btncol{display:flex;flex-direction:column;gap:8px}
.pg-hero{padding:36px 0 24px;text-align:left}
.pg-hero-search{text-align:center}
.pg-searchrow{display:flex;gap:8px;align-items:center}
.pg-input{flex:1;display:block;height:38px;border:1px solid var(--pg-color-border);border-radius:var(--pg-shape-radius);background:var(--pg-color-surface);padding:10px 12px;font-size:13px;color:var(--pg-color-muted)}
.pg-textarea{display:block;height:110px;border:1px solid var(--pg-color-border);border-radius:var(--pg-shape-radius);background:var(--pg-color-surface)}
.pg-card{background:var(--pg-shape-card-fill,var(--pg-color-surface));border:var(--pg-shape-card-border,1px solid var(--pg-color-border));border-radius:var(--pg-shape-radius-card,var(--pg-shape-radius));padding:14px;box-shadow:var(--pg-shape-shadow);backdrop-filter:blur(var(--pg-shape-card-blur,0px));display:flex;flex-direction:column;gap:8px}
.pg-grid{display:grid;gap:var(--pg-space-gutter,14px)}
.pg-grid-2{grid-template-columns:repeat(2,1fr)}.pg-grid-3{grid-template-columns:repeat(3,1fr)}.pg-grid-4{grid-template-columns:repeat(4,1fr)}
/* A horizontally scrolling rail. The right-hand card being clipped is the
   affordance, so it needs to look deliberate: cards keep a fixed width, the
   scroll snaps, and a mask fades the cut edge rather than guillotining it. */
.pg-rail{display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;padding-bottom:6px;
  scroll-snap-type:x proximity;scrollbar-width:thin;
  -webkit-mask-image:linear-gradient(to right,#000 0,#000 calc(100% - 34px),transparent 100%);
  mask-image:linear-gradient(to right,#000 0,#000 calc(100% - 34px),transparent 100%)}
.pg-rail > *{flex:0 0 178px;scroll-snap-align:start}
.pg-rail>*{min-width:150px}
.pg-line{height:9px;border-radius:5px;background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border);width:100%}
.pg-short{width:60%}
.pg-para{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}
/* An image that does not exist yet.

   A flat grey rectangle reads as a broken image, and in a prototype that is
   the wrong reading — there is no photograph because nobody has taken one, not
   because the page failed. A tint drawn from the theme's own accent plus a
   faint diagonal says "picture goes here" instead, and it costs nothing: no
   file, no request, no placeholder service in the export. */
.pg-thumb{height:96px;border-radius:var(--pg-shape-radius);border:1px solid var(--pg-color-border);
  background:
    linear-gradient(135deg,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 55%),
    linear-gradient(160deg,color-mix(in srgb,var(--pg-color-accent) 14%,var(--pg-color-surface-alt)) 0%,var(--pg-color-surface-alt) 70%);
  position:relative;overflow:hidden}
.pg-thumb::after{content:"";position:absolute;left:50%;top:50%;width:26px;height:20px;
  transform:translate(-50%,-50%);border-radius:3px;
  border:1.5px solid color-mix(in srgb,var(--pg-color-accent) 45%,transparent);
  background:
    radial-gradient(circle at 30% 38%,color-mix(in srgb,var(--pg-color-accent) 45%,transparent) 0 2.5px,transparent 3px),
    linear-gradient(to top right,transparent 55%,color-mix(in srgb,var(--pg-color-accent) 30%,transparent) 55% 72%,transparent 72%)}
.pg-thumb-sm{height:46px;width:46px;flex:none}
.pg-icon{width:28px;height:28px;border-radius:8px;background:var(--pg-color-accent);opacity:.25}
.pg-avatar{width:34px;height:34px;border-radius:50%;background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border);flex:none}
.pg-avatar-lg{width:62px;height:62px}.pg-avatar-sm{width:24px;height:24px}
.pg-avatarrow{display:flex;gap:4px}
.pg-list{display:flex;flex-direction:column;gap:8px}
.pg-row{display:flex;gap:10px;align-items:center;padding:10px;border:1px solid var(--pg-color-border);border-radius:var(--pg-shape-radius);background:var(--pg-color-surface)}
.pg-tight{padding:4px 0;border:none;background:none}
.pg-total{border:none;border-top:1px solid var(--pg-color-border);padding-top:8px;justify-content:space-between}
.pg-grow{flex:1;display:flex;flex-direction:column;gap:5px;min-width:0}
.pg-dot{width:8px;height:8px;border-radius:50%;background:var(--pg-color-accent);flex:none}
.pg-check{width:16px;height:16px;border-radius:4px;border:1px solid var(--pg-color-border);flex:none}
.pg-badge{font-size:11px;padding:3px 9px;border-radius:999px;border:1px solid var(--pg-color-border);color:var(--pg-color-muted)}
.pg-badge-solid{background:var(--pg-color-success);color:#fff;border:none}
.pg-badge-warn{background:var(--pg-color-warning);color:#fff;border:none}
.pg-table{width:100%;border-collapse:collapse;font-size:13px}
.pg-table th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--pg-color-muted);padding:8px;border-bottom:1px solid var(--pg-color-border)}
.pg-table td{padding:10px 8px;border-bottom:1px solid var(--pg-color-border)}
.pg-board{display:flex;gap:12px;overflow:auto}
.pg-boardcol{flex:1;min-width:180px;background:var(--pg-color-surface-alt);border-radius:var(--pg-shape-radius);padding:10px;display:flex;flex-direction:column;gap:8px}
.pg-boardcol h4{margin:0}
.pg-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.pg-cal span{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:11px;border:1px solid var(--pg-color-border);border-radius:6px;color:var(--pg-color-muted)}
.pg-cal .pg-cal-on{background:var(--pg-color-accent);color:var(--pg-color-accent-text);border-color:transparent}
.pg-map{position:relative;height:280px;border-radius:var(--pg-shape-radius);overflow:hidden;border:1px solid var(--pg-color-border);background:var(--pg-color-surface-alt)}
.pg-map-sm{height:150px}
.pg-mapgrid{position:absolute;inset:0;background-image:linear-gradient(var(--pg-color-border) 1px,transparent 1px),linear-gradient(90deg,var(--pg-color-border) 1px,transparent 1px);background-size:36px 36px;opacity:.6}
.pg-pin{position:absolute;width:12px;height:12px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--pg-color-accent)}
.pg-route{position:absolute;left:18%;top:32%;width:52%;height:34%;border-left:3px dashed var(--pg-color-accent);border-bottom:3px dashed var(--pg-color-accent);border-radius:0 0 0 30px}
.pg-steps{display:flex;gap:10px;flex-wrap:wrap}
.pg-stepitem{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--pg-color-muted)}
.pg-stepitem b{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--pg-color-border);font-size:11px}
.pg-stepitem.pg-on b{background:var(--pg-color-accent);color:var(--pg-color-accent-text);border-color:transparent}
.pg-timeline{display:flex;flex-direction:column;gap:12px}
.pg-tlrow{display:flex;gap:10px;align-items:flex-start;color:var(--pg-color-muted)}
.pg-tlrow.pg-on{color:var(--pg-color-text)}
.pg-tldot{width:12px;height:12px;border-radius:50%;border:2px solid var(--pg-color-border);margin-top:3px}
.pg-tlrow.pg-on .pg-tldot{background:var(--pg-color-accent);border-color:var(--pg-color-accent)}
.pg-chart{display:flex;align-items:flex-end;gap:6px;height:150px;padding:10px;border:1px solid var(--pg-color-border);border-radius:var(--pg-shape-radius);background:var(--pg-color-surface)}
.pg-chart span{flex:1;background:var(--pg-color-accent);opacity:.75;border-radius:4px 4px 0 0}
.pg-chart-line span{opacity:.35}
.pg-statcard b{font-size:22px;font-family:var(--pg-font-display)}
.pg-up{color:var(--pg-color-success);font-size:11px}
.pg-bar{height:8px;border-radius:999px;background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border);overflow:hidden}
.pg-bar span{display:block;height:100%;background:var(--pg-color-accent)}
.pg-chat{display:flex;flex-direction:column;gap:10px;padding:12px;background:var(--pg-color-surface-alt);border-radius:var(--pg-shape-radius);min-height:280px}
.pg-bubble{max-width:70%;padding:10px 12px;border-radius:14px;background:var(--pg-color-surface);border:1px solid var(--pg-color-border);display:flex;flex-direction:column;gap:6px}
.pg-bubble-me{align-self:flex-end;background:var(--pg-color-accent);border-color:transparent}
.pg-bubble-me .pg-line{background:rgba(255,255,255,.45);border-color:transparent}
.pg-video,.pg-mediablock{height:240px;border-radius:var(--pg-shape-radius);background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border);display:grid;place-items:center}
.pg-play{font-size:26px;color:var(--pg-color-accent)}
.pg-field{display:flex;flex-direction:column;gap:6px;margin-bottom:10px;font-size:12px;color:var(--pg-color-muted)}
.pg-authcard{max-width:380px;margin:56px auto;background:var(--pg-color-surface);border:1px solid var(--pg-color-border);border-radius:var(--pg-shape-radius-large);padding:26px;display:flex;flex-direction:column;gap:12px;box-shadow:var(--pg-shape-shadow)}
.pg-authlink{font-size:12px;color:var(--pg-color-accent);text-align:center}
.pg-pageheader{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.pg-success{background:var(--pg-color-surface-alt);border-radius:var(--pg-shape-radius);padding:16px;justify-content:flex-start}
.pg-tick{width:34px;height:34px;border-radius:50%;background:var(--pg-color-success);color:#fff;display:grid;place-items:center}
.pg-cta{background:var(--pg-color-accent);color:var(--pg-color-accent-text);border-radius:var(--pg-shape-radius-large);padding:26px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.pg-cta h3{margin:0;color:inherit}
.pg-cta .pg-btn{background:var(--pg-color-accent-text);color:var(--pg-color-accent)}
.pg-cta-alt{background:var(--pg-color-surface-alt);color:var(--pg-color-text)}
.pg-cta-alt .pg-btn{background:var(--pg-color-accent);color:var(--pg-color-accent-text)}
.pg-strip{display:flex;gap:10px;flex-wrap:wrap;padding:10px 0}
.pg-chip{font-size:12px;padding:6px 12px;border-radius:999px;background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border)}
.pg-stat{display:flex;flex-direction:column}
.pg-stat b{font-size:20px;font-family:var(--pg-font-display)}
.pg-medal{width:34px;height:34px;border-radius:50%;background:var(--pg-color-warning);opacity:.4}
.pg-price{align-items:flex-start}
.pg-price-featured{border-color:var(--pg-color-accent)}
.pg-amount{font-size:26px;font-family:var(--pg-font-display);font-weight:700}
.pg-step{width:26px;height:26px;border-radius:50%;background:var(--pg-color-accent);color:var(--pg-color-accent-text);display:grid;place-items:center;font-size:12px}
.pg-fab{position:sticky;bottom:14px;align-self:flex-end;background:var(--pg-color-accent);color:var(--pg-color-accent-text);border:none;border-radius:999px;padding:11px 18px;font-size:13px}
.pg-placeholder{border:1px dashed var(--pg-color-border);border-radius:var(--pg-shape-radius);padding:14px;color:var(--pg-color-muted);font-size:12px}
.pg-sectionnav{gap:2px}
.pg-sectionnav a{font-size:13px;padding:7px 10px;border-radius:var(--pg-shape-radius);color:var(--pg-color-muted)}
.pg-sectionnav a.pg-on{background:var(--pg-color-accent);color:var(--pg-color-accent-text)}
.pg-meta{margin-top:18px;font-size:12px;color:#8b95a5;max-width:1180px}
.pg-meta code{color:#c3ccda}
.pg-hidden{display:none}
.pg-flow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 14px}
.pg-flow span{background:#1b212b;border:1px solid #2a3140;border-radius:999px;padding:5px 11px;font-size:12px}
.pg-split2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pg-center{align-items:center;text-align:center}
`;

/**
 * The trait layer.
 *
 * Everything above is structure that every theme shares. This block is what
 * makes one of the thousand themes look like itself: the hero treatment, the
 * card material, the button shape, the density.
 *
 * It is written entirely as attribute selectors on `.pg-frame`, which is the
 * whole point. The renderer stamps `data-hero`, `data-card`, `data-density` and
 * friends onto the frame; swapping a theme means rewriting those attributes and
 * a handful of custom properties. No re-render, no server round trip, no
 * component knows a theme exists. That is what makes the live theme picker
 * instant rather than merely fast.
 */
export const TRAIT_CSS = `
/* ---------------------------------------------------------------- density */
.pg-frame[data-density="compact"]{font-size:13px}
.pg-frame[data-density="compact"] .pg-canvas{padding:14px;gap:10px}
.pg-frame[data-density="compact"] .pg-card{padding:10px;gap:6px}
.pg-frame[data-density="compact"] .pg-row{padding:7px 9px}
.pg-frame[data-density="compact"] .pg-table td{padding:6px 8px}
.pg-frame[data-density="compact"] .pg-hero{padding:20px 0 14px}
.pg-frame[data-density="relaxed"] .pg-canvas{padding:30px;gap:24px}
.pg-frame[data-density="relaxed"] .pg-card{padding:20px;gap:12px}
.pg-frame[data-density="relaxed"] .pg-hero{padding:56px 0 40px}

/* ------------------------------------------------------------------- hero */
.pg-hero-media{height:150px;border-radius:var(--pg-shape-radius-large);background:
  linear-gradient(135deg,var(--pg-color-accent-soft),var(--pg-color-surface-alt));
  border:1px solid var(--pg-color-border);margin-top:16px}
.pg-hero-proof{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.pg-hero-proof span{font-size:11px;padding:5px 10px;border-radius:999px;
  background:var(--pg-color-surface-alt);border:1px solid var(--pg-color-border);color:var(--pg-color-muted)}
.pg-hero-stats{display:flex;gap:26px;flex-wrap:wrap;margin-top:18px}
.pg-hero-stats b{display:block;font-family:var(--pg-font-display);font-size:calc(26px*var(--pg-type-scale));
  font-weight:var(--pg-type-display-weight);color:var(--pg-color-accent-quiet)}
.pg-hero-stats small{color:var(--pg-color-muted);font-size:11px;text-transform:uppercase;letter-spacing:.06em}

.pg-frame[data-hero="minimal"] .pg-hero{padding:30px 0 20px;max-width:640px}
.pg-frame[data-hero="compact"] .pg-hero{padding:18px 0 12px}
.pg-frame[data-hero="compact"] .pg-hero h1{font-size:calc(24px*var(--pg-type-scale))}
.pg-frame[data-hero="statement"] .pg-hero h1{font-size:calc(52px*var(--pg-type-scale));line-height:1.02;max-width:14ch}
.pg-frame[data-hero="statement"] .pg-hero .pg-sub{font-size:16px;max-width:46ch}
.pg-frame[data-hero="gradient"] .pg-hero{padding:44px 28px;border-radius:var(--pg-shape-radius-large);
  background:linear-gradient(135deg,var(--pg-color-accent-soft) 0%,var(--pg-color-surface) 60%,var(--pg-color-bg) 100%);
  border:1px solid var(--pg-color-border)}
.pg-frame[data-hero="dark"] .pg-hero{padding:44px 28px;border-radius:var(--pg-shape-radius-large);
  background:radial-gradient(120% 140% at 12% 0%,var(--pg-color-accent-soft) 0%,transparent 55%),var(--pg-color-surface);
  border:1px solid var(--pg-color-border)}
/* Only the default hero splits. A search or demo hero sets its own variant and
   returns different markup, and forcing a two-column grid onto it would put the
   search field beside the headline instead of under it. */
.pg-frame[data-hero="split"] .pg-hero:has(> .pg-hero-media){display:grid;
  grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:28px;align-items:center}
.pg-frame[data-hero="split"] .pg-hero-media{margin-top:0;height:100%;min-height:190px}
.pg-frame[data-hero="illustrated"] .pg-hero-media{background:
  radial-gradient(circle at 28% 38%,var(--pg-color-accent) 0 12%,transparent 13%),
  radial-gradient(circle at 68% 62%,var(--pg-color-accent-quiet) 0 9%,transparent 10%),
  var(--pg-color-surface-alt)}
.pg-frame[data-hero="metric"] .pg-hero{padding-bottom:8px}

/* ------------------------------------------------------------------ cards */
.pg-frame[data-card="clean"] .pg-card{box-shadow:none}
.pg-frame[data-card="trust"] .pg-card{box-shadow:none}
.pg-frame[data-card="bold"] .pg-card{border-width:2px}
.pg-frame[data-card="metric"] .pg-card strong{font-family:var(--pg-font-display);
  font-size:calc(20px*var(--pg-type-scale));font-weight:var(--pg-type-display-weight)}
.pg-frame[data-card="glass"] .pg-card{background:var(--pg-shape-card-fill);
  -webkit-backdrop-filter:blur(var(--pg-shape-card-blur))}
.pg-frame[data-card="glow"] .pg-card:first-child{border-color:var(--pg-color-accent)}
.pg-frame[data-card="compact"] .pg-card{padding:10px;gap:6px}

/* -------------------------------------------------------------------- CTA */
.pg-frame[data-cta="outline"] .pg-btn-primary{background:transparent}
.pg-frame[data-cta="gradient"] .pg-btn-primary{border:none}
.pg-frame[data-cta="sticky"] .pg-hero .pg-btnrow{position:sticky;bottom:0;z-index:2;
  padding:10px 0;background:linear-gradient(to top,var(--pg-color-bg) 65%,transparent)}
.pg-frame[data-cta="bold"] .pg-btn-primary{text-transform:uppercase;letter-spacing:.04em;font-size:12px}

/* --------------------------------------------------------------- layout   */
.pg-frame[data-layout="table-led"] .pg-grid-3{grid-template-columns:repeat(2,1fr)}
.pg-frame[data-layout="analytics"] .pg-grid-3,
.pg-frame[data-layout="command-center"] .pg-grid-3{grid-template-columns:repeat(4,1fr)}
.pg-frame[data-layout="editorial"] .pg-canvas,
.pg-frame[data-layout="spacious"] .pg-canvas{max-width:78ch;margin:0 auto}
.pg-frame[data-layout="editorial"] .pg-grid-3{grid-template-columns:repeat(2,1fr)}
.pg-frame[data-layout="community"] .pg-grid-3{grid-template-columns:repeat(2,1fr)}

/* Mobile always wins over a theme's desktop opinions — a sidebar at 390px is
   not a style choice, it is a broken layout. */
.pg-frame.pg-mobile[data-hero="split"] .pg-hero:has(> .pg-hero-media){grid-template-columns:1fr}
.pg-frame.pg-mobile .pg-hero-stats{gap:16px}
.pg-frame.pg-mobile[data-hero="statement"] .pg-hero h1{font-size:calc(30px*var(--pg-type-scale))}
`;

/** What both renderers inject: structure first, then the theme's personality. */
export const FULL_CSS = `${BASE_CSS}${TRAIT_CSS}
/* ── landing-page copy, now that there is some ────────────────────────────
   These carry the sentences that replaced the grey skeleton bars in
   HtmlRenderer's ItemsBlock. Sized down from the card title scale because a
   benefit line is supporting copy, not a heading. */
.pg-card .pg-cardsub{display:block;font-size:12.5px;line-height:1.55;color:var(--pg-muted);margin-top:5px}
.pg-card strong{display:block;font-size:14px;line-height:1.35;color:var(--pg-ink)}
.pg-stepcard{padding-top:16px}
.pg-stepcard .pg-step{margin-bottom:10px}
.pg-quote .pg-quotetext{font-size:13.5px;line-height:1.6;color:var(--pg-ink);margin:9px 0 6px}
.pg-quote .pg-avatar{margin-bottom:2px}
`;
