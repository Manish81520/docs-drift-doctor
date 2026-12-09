import type { DocFile, Finding, Workspace } from '../prototype/types'

type Row = { id: string; file: string; file_hash: string; contract_hash: string
  example: { fence: [number, number]; request: [number, number] | null; text: string }
  evidence: { status: 'DD001'|'DD002'|'contract_match'|'unsupported'|'inconclusive'; reason: string; pointer: string; allowed_methods: string[]; candidates: string[] } }
type ScanResponse = { scan_id: string; snapshot_id: string; results: Row[]; inconclusive: boolean }

let session = ''

async function api<T>(route: string, body?: object, method = 'POST'): Promise<T> {
  const response = await fetch('/api/v1/' + route, body ? {
    method, headers: { 'Content-Type': 'application/json', 'X-DDD-Session': session }, body: JSON.stringify(body),
  } : {})
  if (!response.ok) throw new Error(response.status === 409 ? 'Snapshot expired. Reopen the fixture.' : 'Fixture request failed. Check the local service and retry.')
  return response.json()
}

export async function openFixture(id: 'broken'|'clean'): Promise<Workspace> {
  session = (await api<{session_token: string}>('bootstrap')).session_token
  const meta = await api<{ snapshot_id: string; files: {file_id: string}[] }>('workspaces', {fixture_id: id})
  const files = await Promise.all(meta.files.map(async ({file_id}): Promise<DocFile> => {
    const file = await api<{path: string; source: string}>('files/' + encodeURIComponent(file_id))
    return {path: file.path, content: file.source, kind: file.path.endsWith('.md') ? 'markdown' : 'json'}
  }))
  return {name: 'Widgets · ' + id, scenario: id === 'broken' ? 'drifted' : 'clean', files, snapshot: meta.snapshot_id, findings: []}
}

export async function scanFixture(snapshot: string) {
  const scan = await api<ScanResponse>('scans', {snapshot_id: snapshot})
  if (scan.snapshot_id !== snapshot) throw new Error('Snapshot changed. Reopen the fixture.')
  return scanView(scan)
}

function scanView(scan: ScanResponse) {
  const findings: Finding[] = []
  const limitations: string[] = []
  for (const row of scan.results) {
    const {status, reason, pointer, allowed_methods, candidates} = row.evidence
    if (status === 'unsupported' || status === 'inconclusive') {
      limitations.push(`${row.file}:${row.example.fence[0]} · ${status}: ${reason} ${candidates.join(', ')}`)
    } else if (status === 'DD001' || status === 'DD002') {
      if (!row.example.request) throw new Error('Missing request location')
      findings.push({id: row.id, rule: status, file: row.file, line: row.example.request[0],
        fence: row.example.fence, request: row.example.request, before: row.example.text, after: '',
        title: status === 'DD001' ? 'Endpoint not in contract' : 'HTTP method mismatch',
        detail: reason, contract: [pointer, allowed_methods.join(', ')].filter(Boolean).join(' · ')})
    }
  }
  if (scan.inconclusive && !limitations.length) limitations.push('Inconclusive scan: no supported examples.')
  return {findings, limitations, scanId: scan.scan_id, examples: scan.results.map(row => ({
    id: row.id, label: `Line ${row.example.request?.[0] ?? row.example.fence[0]} · ${row.example.text}`,
  }))}

}

export type RuntimeEvidence = {
  example_id: string; execution_id: string; status: 'passed'|'failed'|'blocked'|'error'
  method: string|null; path: string|null; status_code: number|null; body: string
  phase: string; reason: string; duration_ms: number; truncated: boolean
  assertions: {name: string; passed: boolean; observed: string|number}[]
}
export function executeFixture(scanId: string, exampleId: string) {
  return api<RuntimeEvidence>('executions', {scan_id:scanId, example_id:exampleId})
}

export type Patch = {example_id:string; scan_id:string; patch_id:string; diff:string; diff_sha256:string; candidate_hash:string; replacement:string; origin:'fixture'|'human'}
export type Verified = {verification_id:string; status:'passed'|'failed'|'inconclusive'; static_check?:string; reason:string; runtime?:RuntimeEvidence}
export function proposePatch(scan_id:string, example_id:string, replacement?:string) {
  return api<Patch>('patches',{scan_id,example_id,origin:replacement===undefined?'fixture':'human',replacement_line:replacement})
}
export function revokePatch(id:string) { return api('patches/'+id, {}, 'DELETE') }
export function verifyPatch(p:Patch) {
  return api<Verified>('verifications',{patch_id:p.patch_id,reviewed_diff_sha256:p.diff_sha256,approve:true})
}
export async function advancePatch(v:Verified, workspace:Workspace):Promise<Workspace> {
  const result=await api<{snapshot_id:string;scan:ScanResponse;path:string;source:string}>('workspace/advance',{verification_id:v.verification_id})
  return {...workspace,...scanView(result.scan), snapshot:result.snapshot_id,
    files:workspace.files.map(f=>f.path===result.path?{...f,content:result.source}:f)}
}

export function protectFixture(snapshot_id:string) {
  return api<{exit_code:number; executions:RuntimeEvidence[]}>('checks',{snapshot_id})
}
export async function bootstrapFixture(signal:AbortSignal) {
  const response=await fetch('/api/v1/bootstrap',{signal,cache:'no-store'})
  if (!response.ok || typeof (await response.json()).session_token!=='string') throw new Error('Bootstrap unavailable')
}
