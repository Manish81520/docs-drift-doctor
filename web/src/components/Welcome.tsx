// =============================================================================
// Welcome.tsx — landing screen: intro copy, demo picker and specimen card.
// =============================================================================

import { scenarios } from '../lib/constants'
import type { Scenario } from '../prototype/types'
import { Icon } from '../ui'

type WelcomeProps = {
  scenario: Scenario
  onScenarioChange: (value: Scenario) => void
  busy: string                  // loading label ('' when idle)
  error: string
  hasWorkspace: boolean         // show "Resume your current preview"
  onFixture: (id: 'broken'|'clean') => void
  onOpenDemo: () => void
  onConnect: () => void
  onResume: () => void
  onPreviewSplash: () => void
}

export function Welcome({
  scenario,
  onScenarioChange,
  busy,
  error,
  hasWorkspace,
  onOpenDemo, onFixture,
  onConnect,
  onResume,
  onPreviewSplash,
}: WelcomeProps) {
  return (
    <main tabIndex={-1} id="main" className="welcome-layout">
      {/* ---------- Left: copy + demo picker ---------- */}
      <section className="welcome-copy">
        <h1>
          A closer read<br />of your API docs.
        </h1>
        <p className="lead">
          Find the drift in an example. Follow the evidence. Review a repair before it changes anything.
        </p>
        <p className="welcome-detail">
          An interactive preview of the complete workflow, using a controlled FastAPI demo with two documentation
          errors.
        </p>

        <div className="demo-form">
          <label htmlFor="scenario">Choose a demo</label>
          <select
            id="scenario"
            value={scenario}
            onChange={(event) => onScenarioChange(event.target.value as Scenario)}
            disabled={!!busy}
          >
            {Object.entries(scenarios).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          {/* Primary CTA: label + arrow centered together; arrow hidden while loading */}
          <button className="primary demo-cta" onClick={onOpenDemo} disabled={!!busy}>
            <span>{busy || 'Open demo workspace'}</span>
            {!busy && <Icon name="arrow" />}
          </button>

          <button className="quiet" disabled={!!busy} onClick={() => onFixture('broken')}>Open broken Widget fixture</button>
          <button className="quiet" disabled={!!busy} onClick={() => onFixture('clean')}>Open clean Widget fixture</button>

          {/* Secondary: preview the repository-connection flow */}
          <button className="quiet demo-link" onClick={onConnect} disabled={!!busy}>
            <Icon name="branch" />
            <span>Preview repository connection</span>
          </button>

          {/* Only shown when a workspace already exists */}
          {hasWorkspace && (
            <button className="inline-link demo-link" onClick={onResume}>
              Resume your current preview
            </button>
          )}
        </div>

        {error && <p role="alert" className="error-message">{error}</p>}
      </section>

      {/* ---------- Right: illustrative specimen card (static) ---------- */}
      <section className="welcome-specimen" aria-label="Illustrative documentation repair">
        <div className="specimen-heading">
          <Icon name="file" />
          <span>docs / quickstart.md</span>
          <span>Mock fixture</span>
        </div>
        <div className="specimen-page">
          <h2>Retrieve a widget</h2>
          <p>Read a record from your inventory.</p>

          <div className="specimen-code">
            <span className="muted">HTTP request</span>
            <code>GET /v1/widget/42</code>
            <span className="warning">
              <Icon name="alert" size={15} /> DD001 · Endpoint not in contract
            </span>
          </div>

          <p className="specimen-explanation">
            The path in the guide and the path in the contract have drifted apart.
          </p>

          <div className="mini-diff">
            <div><span>−</span><code>GET /v1/widget/42</code></div>
            <div><span>+</span><code>GET /v1/widgets/42</code></div>
          </div>

          <div className="specimen-foot">
            <Icon name="check" size={17} /> A one-line, documentation-only repair
          </div>
        </div>
      </section>

      {/* ---------- Footer: workflow summary ---------- */}
      <footer className="welcome-footer">
        <span>
          Detect <b>→</b> Reproduce <b>→</b> Repair <b>→</b> Verify <b>→</b> Protect
        </span>
        <button className="inline-link" onClick={onPreviewSplash}>Preview splash</button>
      </footer>
    </main>
  )
}
