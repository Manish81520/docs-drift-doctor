// =============================================================================
// Splash.tsx — branded entry screen shown while fixtures load.
// =============================================================================

import { Icon, Mark } from '../ui'

type SplashProps = {
  busy:string
  error:string
  onEnter: () => void
}

export function Splash({ onEnter,busy,error }: SplashProps) {
  return (
    <main className="splash">
      <Mark large />
      <h1>Docs Drift Doctor</h1>
      <p>API documentation, with the evidence attached.</p>
      <span role="status">{error || busy || 'Workspace ready'}</span>
      {error && <button className="quiet" onClick={()=>window.location.reload()}>Retry startup</button>}
      <button className="primary" disabled={!!busy} onClick={onEnter}>
        <span>Enter prototype</span>
        <Icon name="arrow" />
      </button>
    </main>
  )
}
