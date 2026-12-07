// =============================================================================
// Masthead.tsx — top header + simulation banner, shared by Welcome and Workspace.
// =============================================================================

import { Mark } from '../ui'

type MastheadProps = {
  busy: boolean
  onHome: () => void
  onServiceStatus: () => void
}

export function Masthead({ busy, onHome, onServiceStatus }: MastheadProps) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to workspace</a>

      {/* ---------- Header ---------- */}
      <header className="masthead">
        <button className="brand" onClick={onHome} disabled={busy}>
          <Mark />
          <span>Docs Drift Doctor</span>
        </button>
        <span className="mock-label">
          Prototype <span className="desktop-only">/ mock data</span>
        </span>
        <button className="quiet service-button" onClick={onServiceStatus} disabled={busy}>
          Service status
        </button>
      </header>

      {/* ---------- Simulation banner ---------- */}
      <div className="simulation-bar">
        <span className="simulation-dot" />
        Simulation mode <span>— no repositories, API examples or CI jobs are executed.</span>
      </div>
    </>
  )
}
