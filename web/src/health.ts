export interface Health {
  service: 'docs-drift-doctor'
  status: 'ready'
  version: string
  checked_at: string
  uptime_seconds: number
  request_id: string
}

export class HealthError extends Error {
  constructor(public kind: 'disconnected' | 'error', message: string) {
    super(message)
  }
}

function isHealth(value: unknown): value is Health {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return data.service === 'docs-drift-doctor' && data.status === 'ready'
    && typeof data.version === 'string' && data.version.length > 0
    && typeof data.checked_at === 'string' && Number.isFinite(Date.parse(data.checked_at))
    && typeof data.uptime_seconds === 'number' && Number.isFinite(data.uptime_seconds)
    && data.uptime_seconds >= 0
    && typeof data.request_id === 'string' && data.request_id.length > 0
}

export async function getHealth(signal: AbortSignal): Promise<Health> {
  let response: Response
  try {
    response = await fetch('/api/v1/health', { signal, cache: 'no-store' })
  } catch {
    throw new HealthError('disconnected', 'The local service could not be reached. Check that make dev is running, then retry.')
  }
  if ([502, 504].includes(response.status)) {
    throw new HealthError('disconnected', 'The development proxy could not reach the backend. Check the backend terminal, then retry.')
  }
  if (!response.ok) {
    throw new HealthError('error', `The service returned HTTP ${response.status}. Check the backend terminal, then retry.`)
  }
  let data: unknown
  try { data = await response.json() } catch {
    throw new HealthError('error', 'The service returned an unreadable response. Check the backend version, then retry.')
  }
  if (!isHealth(data)) {
    throw new HealthError('error', 'The health response did not match this application. Check the backend version, then retry.')
  }
  return data
}
