// =============================================================================
// Splash.tsx — branded entry screen shown while fixtures load.
// =============================================================================

import { Icon, Mark } from '../ui'

type SplashProps = {
  onEnter: () => void
}

export function Splash({ onEnter }: SplashProps) {
  return (
    <main className="splash">
      <Mark large />
      <h1>Docs Drift Doctor</h1>
      <p>API documentation, with the evidence attached.</p>
      <span className="mock-label">Interactive prototype</span>
      <button className="primary" onClick={onEnter}>
        <span>Enter prototype</span>
        <Icon name="arrow" />
      </button>
    </main>
  )
}
