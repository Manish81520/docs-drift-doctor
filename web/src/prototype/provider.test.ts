import { expect, test, vi } from 'vitest'
import { authoredFindings, fixture } from './fixtures'
import { mockProvider } from './provider'

async function finish<T>(promise: Promise<T>) { await vi.advanceTimersByTimeAsync(450); return promise }
test('fixture locations identify the exact request line; clean/empty have no findings', () => {
  const broken = fixture('drifted')
  for (const finding of broken.findings) expect(broken.files.find((file) => file.path === finding.file)?.content.split('\n')[finding.line - 1]).toBe(finding.before)
  expect(fixture('clean').findings).toEqual([])
  expect(fixture('empty').files[1]?.content).toContain('not** a verified document')
})
test('mock execution is labeled, GET fails and POST is blocked without fetch', async () => {
  vi.useFakeTimers(); const fetch = vi.fn(); vi.stubGlobal('fetch', fetch)
  const [endpoint, method] = authoredFindings
  expect(endpoint).toBeDefined(); expect(method).toBeDefined()
  const failed = await finish(mockProvider.execute(endpoint!)); const blocked = await finish(mockProvider.execute(method!))
  expect(failed).toMatchObject({ mode: 'simulated', status: 'failed' })
  expect(blocked).toMatchObject({ mode: 'simulated', status: 'blocked', response: 'No request sent' })
  expect(fetch).not.toHaveBeenCalled()
})
test('simulation rejects wrong proposals and explicitly labels passing fixture checks', async () => {
  vi.useFakeTimers(); const finding = authoredFindings[0]!
  expect((await finish(mockProvider.verify(finding, 'GET /wrong'))).passed).toBe(false)
  expect((await finish(mockProvider.verify(finding, finding.after)))).toMatchObject({ passed: true, candidate: finding.after, mode: 'simulated' })
  expect((await finish(mockProvider.protect(1))).passed).toBe(false)
  expect((await finish(mockProvider.protect(0))).log).toContain('no CI job ran')
})
test('each workspace is isolated from prior in-memory changes', () => {
  const first = fixture('drifted'); first.files[0]!.content = 'modified'
  first.findings[0]!.title = 'modified'
  expect(fixture('drifted').files[0]!.content).not.toBe('modified')
  expect(fixture('drifted').findings[0]!.title).not.toBe('modified')
})
