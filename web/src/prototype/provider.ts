import { fixture } from './fixtures'
import type { PrototypeProvider } from './types'

// Deliberate demo latency makes loading states reviewable. No network, engine,
// repository, API execution or independent security verification happens here.
const pause = () => new Promise<void>((resolve) => window.setTimeout(resolve, 450))
export const mockProvider: PrototypeProvider = {
  async open(scenario, name) {
    await pause()
    if (scenario === 'error') throw new Error('The simulated repository could not be loaded. Choose another demo or retry this error scenario.')
    return fixture(scenario, name)
  },
  async scan(workspace) { await pause(); return structuredClone(workspace.findings) },
  async execute(finding) {
    await pause()
    const blocked = finding.rule === 'DD002'
    return { mode: 'simulated', status: blocked ? 'blocked' : 'failed', request: finding.before,
      response: blocked ? 'No request sent' : 'HTTP/1.1 404 Not Found\ncontent-type: application/json\n\n{"detail":"Not Found"}',
      explanation: blocked ? 'Only controlled GET requests are permitted. Review the method correction before a simulated fresh GET.' : 'Fixture response: expected 200, received 404. The singular endpoint is absent.' }
  },
  async propose(finding) { await pause(); return finding.after },
  async verify(finding, candidate) {
    await pause()
    const exact = candidate === finding.after
    return { mode: 'simulated', passed: exact, candidate, checks: [
      { name: 'Documentation-only request-line change', passed: !candidate.includes('\n') && candidate.startsWith('GET ') },
      { name: 'DD001 / DD002 contract recheck', passed: exact },
      { name: 'Fresh GET → 200, response id → 42', passed: exact },
    ] }
  },
  async protect(remaining) {
    await pause()
    return { mode: 'simulated', passed: remaining === 0, log: `SIMULATION ONLY — no CI job ran\n\nLoad in-memory documentation … done\nCompare with bundled contract … ${remaining} remaining findings\nSupported example coverage … 2 / 2\nExit code preview … ${remaining === 0 ? '0 (pass)' : '1 (drift found)'}\n\nA real CLI and GitHub Actions integration are not implemented.` }
  },
}
