import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ServiceStatus as App } from './ServiceStatus'

const response = { service: 'docs-drift-doctor', status: 'ready', version: 'test-version',
  checked_at: '2026-12-03T06:00:00Z', uptime_seconds: 12, request_id: 'test-request' }

test('initial loading is honest, then displays data from the backend', async () => {
  let resolve!: (value: Response) => void
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((done) => { resolve = done })))
  render(<App />)
  expect(screen.getByRole('status')).toHaveTextContent('Checking connection')
  expect(screen.getByRole('button')).toBeDisabled()
  await act(async () => { resolve(Response.json(response)) })
  expect(await screen.findByText('Backend connected')).toBeVisible()
  expect(screen.getByText('test-version')).toBeVisible()
  expect(fetch).toHaveBeenCalledWith('/api/v1/health', expect.objectContaining({ cache: 'no-store' }))
})

test('network failure is disconnected and retry can recover', async () => {
  const request = vi.fn().mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(Response.json(response))
  vi.stubGlobal('fetch', request)
  render(<App />)
  expect(await screen.findByText('Backend disconnected')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Retry connection' }))
  expect(await screen.findByText('Backend connected')).toBeVisible()
})

test.each([
  [() => new Response('unavailable', { status: 503 }), 'HTTP 503'],
  [() => Response.json({ status: 'ready' }), 'did not match'],
  [() => new Response('<html>not JSON</html>'), 'unreadable response'],
])('invalid service responses cannot display connected', async (makeResponse, message) => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => makeResponse()))
  render(<App />)
  expect(await screen.findByText('Connection error')).toBeVisible()
  expect(screen.getByText(new RegExp(message))).toBeVisible()
  expect(screen.queryByText('Backend connected')).not.toBeInTheDocument()
})

test('a later failed check clears the previous success', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(response))
    .mockRejectedValueOnce(new TypeError('lost connection')))
  render(<App />)
  await screen.findByText('Backend connected')
  await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
  await screen.findByText('Backend disconnected')
  expect(screen.queryByText('test-version')).not.toBeInTheDocument()
})

test('unmount aborts an in-flight request', async () => {
  let signal: AbortSignal | undefined
  vi.stubGlobal('fetch', vi.fn((_url: string, options: RequestInit) => {
    signal = options.signal ?? undefined
    return new Promise<Response>(() => {})
  }))
  const view = render(<App />)
  await waitFor(() => expect(signal).toBeDefined())
  view.unmount()
  expect(signal?.aborted).toBe(true)
})

test('a stalled request times out instead of staying in loading', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
    options.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
  })))
  render(<App />)
  await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
  expect(screen.getByRole('status')).toHaveTextContent('Backend disconnected')
  expect(screen.getByRole('button', { name: 'Retry connection' })).toBeEnabled()
})

test('periodic checks detect loss of a previously live backend', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(response))
    .mockRejectedValueOnce(new TypeError('offline')))
  render(<App />)
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  expect(screen.getByRole('status')).toHaveTextContent('Backend connected')
  await act(async () => { await vi.advanceTimersByTimeAsync(15000) })
  expect(screen.getByRole('status')).toHaveTextContent('Backend disconnected')
  expect(fetch).toHaveBeenCalledTimes(2)
})
