// =============================================================================
// Masthead.tsx — top header + simulation banner, shared by Welcome and Workspace.
// =============================================================================

import { Mark } from '../ui'

type MastheadProps = {
  real?: boolean
  busy: boolean
  mobileEvidence: boolean
  onHome: () => void
  onServiceStatus: () => void
}

export function Masthead({ real, busy, mobileEvidence, onHome, onServiceStatus }: MastheadProps) {
  return (
    <>
      <a className={mobileEvidence ? 'skip-link skip-document' : 'skip-link'} href="#main">Skip to workspace</a>
      {mobileEvidence && <a className="skip-link skip-evidence" href="#evidence">Skip to evidence</a>}

      {/* ---------- Header ---------- */}
      <header className="masthead">
        <button className="brand" onClick={onHome} disabled={busy}>
          <Mark />
          <span>Docs Drift Doctor</span>
        </button>
        <span className="mock-label">
          {real ? 'Pinned fixture' : 'Prototype / mock data'}
        </span>
        <button className="quiet service-button" onClick={onServiceStatus} disabled={busy}>
          Service status
        </button>
      </header>

      {/* ---------- Simulation banner ---------- */}
      <div className="simulation-bar">
        <span className="simulation-dot" />
        {real ? 'Local contract scan' : 'Simulation mode'} <span>{real ? '— reproduction uses the local Widgets demo.' : '— no repositories, API examples or CI jobs are executed.'}</span>
      </div>
    </>
  )
}
