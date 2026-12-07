import { useEffect, useState } from 'react'
import { getHealth, HealthError, type Health } from './health'

type Connection =
  | { state: 'checking' }
  | { state: 'connected'; health: Health }
  | { state: 'disconnected' | 'error'; message: string }

export function ServiceStatus() {
  const [connection, setConnection] = useState<Connection>({ state: 'checking' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 5000)
    void getHealth(controller.signal).then(
      (health) => { if (active) setConnection({ state: 'connected', health }) },
      (error: unknown) => {
        if (active) {
          setConnection({ state: error instanceof HealthError ? error.kind : 'error',
            message: error instanceof Error ? error.message : 'The connection check failed. Retry the check.' })
        }
      },
    ).finally(() => window.clearTimeout(timeout))
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [attempt])

  useEffect(() => {
    const interval = window.setInterval(() => setAttempt((value) => value + 1), 15000)
    return () => window.clearInterval(interval)
  }, [])

  const labels = { checking: 'Checking connection', connected: 'Backend connected',
    disconnected: 'Backend disconnected', error: 'Connection error' }

  return (
        <section className="connection" aria-label="Real service connection">
          <p>This is a real health request. All documentation workflow results elsewhere in this prototype are simulated.</p>
          <div className={`connection-status ${connection.state}`} role="status" aria-live="polite">
            <span className="status-symbol" aria-hidden="true" />
            <span>{labels[connection.state]}</span>
          </div>
          {connection.state === 'checking' && <p>Requesting a fresh health response from the backend.</p>}
          {(connection.state === 'disconnected' || connection.state === 'error') && <p className="recovery">{connection.message}</p>}
          {connection.state === 'connected' && (
            <dl>
              <div><dt>Service</dt><dd>{connection.health.service}</dd></div>
              <div><dt>Version</dt><dd>{connection.health.version}</dd></div>
              <div><dt>Checked at</dt><dd><time dateTime={connection.health.checked_at}>{new Date(connection.health.checked_at).toLocaleTimeString()}</time></dd></div>
              <div><dt>Uptime</dt><dd>{Math.floor(connection.health.uptime_seconds)} s</dd></div>
            </dl>
          )}
          <button type="button" onClick={() => { setConnection({ state: 'checking' }); setAttempt((value) => value + 1) }} disabled={connection.state === 'checking'}>
            {connection.state === 'checking' ? 'Checking…' : connection.state === 'connected' ? 'Check again' : 'Retry connection'}
          </button>
          <p className="connection-note">Checks every 15 seconds. A connection confirms service availability, not documentation correctness.</p>
          <details>
            <summary>Connection details</summary>
            <p>Same-origin request through <code>/api/v1/health</code>.</p>
            {connection.state === 'connected' && <p>Response ID <code className="request-id">{connection.health.request_id}</code></p>}
          </details>
        </section>
  )
}
