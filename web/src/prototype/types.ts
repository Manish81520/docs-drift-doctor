export type Scenario = 'drifted' | 'clean' | 'empty' | 'error'
export type Stage = 'detect' | 'reproduce' | 'repair' | 'verify' | 'protect'
export type DocFile = { path: string; content: string; kind: 'markdown' | 'json' }
export type Finding = {
  id: string; rule: 'DD001' | 'DD002'; title: string; detail: string
  fence?: [number, number]; request?: [number, number]; file: string; line: number; before: string; after: string; contract: string
}
export type Workspace = { scanId?: string; examples?: {id:string; label:string}[]; snapshot?: string; limitations?: string[]; name: string; scenario: Scenario; files: DocFile[]; findings: Finding[] }
export type Execution = { mode: 'simulated'; status: 'failed' | 'blocked'; request: string; response: string; explanation: string }
export type Verification = { mode: 'simulated'; passed: boolean; candidate: string; checks: { name: string; passed: boolean }[] }
// The UI consumes this boundary; replace the mock adapter with an API adapter later.
export interface PrototypeProvider {
  open(scenario: Scenario, name?: string): Promise<Workspace>
  scan(workspace: Workspace): Promise<Finding[]>
  execute(finding: Finding): Promise<Execution>
  propose(finding: Finding): Promise<string>
  verify(finding: Finding, candidate: string): Promise<Verification>
  protect(remaining: number): Promise<{ mode: 'simulated'; passed: boolean; log: string }>
}
