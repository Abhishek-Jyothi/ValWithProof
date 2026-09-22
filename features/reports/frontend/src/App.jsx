import { useCallback, useEffect, useRef, useState } from 'react'
import { getHealth, validateIdea } from './api'
import ComparablesTable from './components/ComparablesTable'
import DemandPanel from './components/DemandPanel'
import EvidenceGrid from './components/EvidenceGrid'
import Icon from './components/Icon'
import IdeaBanner from './components/IdeaBanner'
import Interpretation from './components/Interpretation'
import Loading from './components/Loading'
import Logo from './components/Logo'
import NarrativeSection from './components/NarrativeSection'
import Personas from './components/Personas'
import PricingPanel from './components/PricingPanel'
import ScoreBreakdown from './components/ScoreBreakdown'
import ScorePanel from './components/ScorePanel'

/** Sections in report order. Used for the sidebar jump-links, which are the
 *  one piece of navigation this app genuinely needed — the report runs to
 *  eight sections and there was previously no way to move around it. */
const SECTIONS = [
  { id: 'verdict', label: 'Verdict', icon: 'gauge' },
  { id: 'interpretation', label: 'How we read it', icon: 'doc' },
  { id: 'audience', label: "Who you'd sell to", icon: 'users' },
  { id: 'comparables', label: 'Comparable companies', icon: 'db' },
  { id: 'evidence', label: 'Evidence', icon: 'chart' },
  { id: 'judgement', label: 'Judgement', icon: 'shield' },
]

/* The idea is asked for once, on the ValWithProof home page, and arrives here
   as ?idea=. This app no longer collects it — asking the same question in four
   places was the thing that made four features feel like four products. */
const params = new URLSearchParams(window.location.search)
const SHARED_IDEA = (params.get('idea') || '').trim()
const SHELL_HOME = params.get('home') || '/'

/* `embed=1` means this is running inside the ValWithProof product shell, which
   already draws a sidebar and a header. Drawing a second set of both is what
   made one product look like three stacked frames, so when embedded this app
   renders its content and nothing else.
   Opened on its own port it is still the complete application it was built as
   — the flag is absent, and the sidebar and topbar below render as always. */
const EMBED = params.get('embed') === '1'

export default function App() {
  const [health, setHealth] = useState(null)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [topK] = useState(50)
  const [navOpen, setNavOpen] = useState(false)
  const [active, setActive] = useState('verdict')
  const resultsRef = useRef(null)
  const ranShared = useRef(false)

  useEffect(() => {
    getHealth().then(setHealth).catch(() => {})
  }, [])

  // Highlight the section currently in view in the sidebar.
  useEffect(() => {
    if (!report) return
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id)
      },
      { rootMargin: '-80px 0px -65% 0px' },
    )
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [report])

  const submit = useCallback(async (idea) => {
    setBusy(true)
    setError(null)
    try {
      const data = await validateIdea(idea, topK)
      setReport(data)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({
          behavior: reduce ? 'auto' : 'smooth', block: 'start',
        }))
    } catch (e) {
      setError(e.message)
      setReport(null)
    } finally {
      setBusy(false)
    }
  }, [topK])

  /* Run the shared idea once. `submit` is rebuilt whenever topK changes, so the
     ref — not the dependency list — is what keeps this to a single run. */
  useEffect(() => {
    if (!SHARED_IDEA || ranShared.current) return
    ranShared.current = true
    submit(SHARED_IDEA)
  }, [submit])

  const jump = (id) => {
    setNavOpen(false)
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div className={`app${navOpen ? ' nav-open' : ''}${EMBED ? ' embed' : ''}`}>
      <div className="scrim" onClick={() => setNavOpen(false)} />

      {/* ─────────── sidebar ─────────── */}
      {!EMBED && (
      <aside className="sidebar">
        <div className="sb-top">
          {/* Top-left, and it goes home. This was the letters "VP" set in a
              gradient box — a stand-in for the mark, in a corner where every
              other surface of the product shows the mark itself. `home=` is
              the shell's own parameter, already read at the top of this file,
              so a report opened from the product returns to the product and
              one opened standalone returns to its own root. */}
          <a className="logo" href={SHELL_HOME} aria-label="ValWithProof home">
            <Logo className="logo-mark" size={32} />
            <span className="logo-name">ValWithProof</span>
          </a>
        </div>

        <nav className="sb-nav" aria-label="Report sections">
          <p className="sb-head">Report</p>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={`sb-link${active === s.id && report ? ' active' : ''}`}
              onClick={() => jump(s.id)}
              disabled={!report}
              aria-current={active === s.id && report ? 'true' : undefined}
            >
              <Icon name={s.icon} />
              <span>{s.label}</span>
              {s.id === 'comparables' && report && (
                <span className="sb-count">{report.comparables.length}</span>
              )}
              {s.id === 'audience' && report?.personas?.length > 0 && (
                <span className="sb-count">{report.personas.length}</span>
              )}
            </button>
          ))}

          <p className="sb-head">Evidence base</p>
          <div style={{ padding: '0 11px' }}>
            <div className="metric" style={{ padding: 14 }}>
              <div className="metric-v" style={{ fontSize: 22 }}>
                {health?.records ? Number(health.records).toLocaleString() : '—'}
              </div>
              <div className="metric-k">companies indexed</div>
              <div className="metric-b">{health?.model ?? 'loading…'}</div>
            </div>
          </div>
        </nav>

        <div className="sb-foot">
          <p className="hint">
            Numbers are computed from the knowledge base, never generated.
          </p>
        </div>
      </aside>
      )}

      {/* ─────────── main ─────────── */}
      <div className="main">
        {!EMBED && (
        <header className="topbar">
          <button
            className="btn icon hamburger"
            aria-label="Open navigation"
            onClick={() => setNavOpen(true)}
          >
            <Icon name="menu" size={20} />
          </button>

          <nav className="crumbs" aria-label="Breadcrumb">
            <span className="crumb-link hide-sm">Validation</span>
            <span className="hide-sm" aria-hidden="true">/</span>
            <b>
              {report
                ? report.idea.raw_idea.slice(0, 52).trim() + (report.idea.raw_idea.length > 52 ? '…' : '')
                : 'New report'}
            </b>
          </nav>

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            {report && (
              <span className="pill brand hide-sm" style={{ marginLeft: 0 }}>
                score {report.score.total.toFixed(0)}/100
              </span>
            )}
          </div>
        </header>
        )}

        <div className="content">
          <div style={{ marginBottom: 'var(--s-3)' }}>
            <h1 className="h1">Validate a startup idea</h1>
            <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 6 }}>
              Searched against {health?.records ? Number(health.records).toLocaleString() : '278,288'} real
              companies. Every figure below is arithmetic on records that exist.
            </p>
          </div>

          {/* The sidebar's jump-links, kept as content rather than chrome.
              The report runs to six sections and moving around it by hand is
              worse than one row of pills that scrolls away with the page. */}
          {EMBED && report && (
            <nav className="section-nav" aria-label="Report sections">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  className={`section-pill${active === s.id ? ' active' : ''}`}
                  onClick={() => jump(s.id)}
                  aria-current={active === s.id ? 'true' : undefined}
                >
                  <Icon name={s.icon} size={15} />
                  <span>{s.label}</span>
                </button>
              ))}
              <span className="section-nav-score">
                score {report.score.total.toFixed(0)}/100
              </span>
            </nav>
          )}

          <IdeaBanner idea={SHARED_IDEA} home={SHELL_HOME} busy={busy} />

          {error && (
            <div className="card" role="alert">
              <div className="error-box">{error}</div>
            </div>
          )}

          {busy && <Loading />}

          {report && !busy && (
            <div ref={resultsRef} className="fade-in" aria-live="polite">
              <p className="section-label" id="verdict">Verdict</p>
              <ScorePanel
                score={report.score}
                idea={report.idea}
                pdfUrl={report.pdf_url}
                generatedOn={report.generated_on}
              />

              <p className="section-label" id="interpretation">How we read your idea</p>
              <Interpretation idea={report.idea} />
              <ScoreBreakdown score={report.score} />

              <p className="section-label" id="audience">Who you&rsquo;d sell to</p>
              <Personas
                personas={report.personas}
                buyerUserNote={report.buyer_user_note}
              />
              <PricingPanel pricing={report.pricing} />

              <p className="section-label" id="comparables">Comparable companies</p>
              <ComparablesTable
                comparables={report.comparables}
                bands={report.stats.band_thresholds}
              />

              {/* The summary sits below the comparables it summarises: a headline
                  count of "46 similar companies" means little until you have seen
                  who those companies are. */}
              <p className="section-label" id="evidence">Evidence</p>
              <EvidenceGrid stats={report.stats} />
              <DemandPanel stats={report.stats} />

              <p className="section-label" id="judgement">Judgement</p>
              <div className="narrative">
                <NarrativeSection title="Opportunity" items={report.opportunity} />
                <NarrativeSection title="Risks" items={report.risks} variant="risk" />
              </div>
              <NarrativeSection
                title="Recommended next steps"
                items={report.next_steps}
              />
              <NarrativeSection
                title="Limitations of this evidence"
                items={report.limitations}
                variant="limit"
                className="limitations"
                note="Read this before acting on the score. A high score means this space is real and active — it never means customers will buy this."
              />
            </div>
          )}

          {/* "The people behind ValWithProof" used to sit here. It is context
              about the company, not about a report, so it moved to the foot of
              the product home page. TeamPanel.jsx stays on disk, unimported. */}

          <footer className="footer">
            Numbers are computed from the startup knowledge base, not generated.
            {health?.records && ` ${Number(health.records).toLocaleString()} records indexed.`}
          </footer>
        </div>
      </div>
    </div>
  )
}
