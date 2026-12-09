// =============================================================================
// Inspector.tsx — right-hand "Evidence inspector" pane.
//
// Shows one of four states:
//   1. Protect stage        → CI simulation + report download
//   2. Not scanned yet      → prompt to scan
//   3. Scanned, no selection→ list of findings
//   4. Finding selected     → evidence + the current stage's actions
// =============================================================================

import { CONTRACT_FILE } from '../lib/constants'
import type { Workflow } from '../hooks/useWorkflow'
import type { Workspace } from '../prototype/types'
import { Icon } from '../ui'

type InspectorProps = {
  wf: Workflow
  workspace: Workspace // non-null: only rendered inside the workspace screen
}

export function Inspector({ wf, workspace }: InspectorProps) {
  return (
    <aside
      id="evidence"
      tabIndex={-1}
      className={`inspector ${wf.mobileEvidence ? 'mobile-visible' : ''}`}
      aria-label="Contextual evidence"
    >
      <div className="pane-label">
        <h2>Evidence inspector</h2>
        {/* Mobile only: back to the document */}
        <button className="icon-button evidence-close" aria-label="Back to document" onClick={wf.closeEvidence}>
          <Icon name="close" />
        </button>
      </div>

      <div className="inspector-content">
        <span className="evidence-mode">{workspace.snapshot ? (wf.stage==='protect'?'Local validation':'Static contract evidence') : 'Simulated evidence'}</span>

        {workspace.snapshot && wf.stage==='protect' ? <section>
          <h3>Validate this snapshot</h3><p>Rerun detection and bounded Widgets GETs locally. Hosted CI runs on push.</p>
          <button className="primary" disabled={!wf.scanned || !!wf.busy} onClick={()=>void wf.runProtection()}>{wf.busy || 'Run local validation'}</button>
          {wf.protection && <p role="status">{wf.protection.log}</p>}
          {wf.scanned && <a href="/api/v1/report" download="workspace-evidence.json">Export evidence</a>}
        </section> : workspace.snapshot ? <>
          {wf.finding ? <>
            <h3>{wf.finding.rule} · {wf.finding.title}</h3>
            <p>{wf.finding.file} · Line {wf.finding.line}</p>
            <code className="request-line">{wf.finding.before}</code>
            <p>{wf.finding.detail}</p><code className="request-line">{wf.finding.contract}</code>
            <button className="inline-link" onClick={() => wf.selectFile('openapi.json')}>Open contract file</button>
          </> : <p>{!wf.scanned ? 'Scan the pinned fixture.' : workspace.findings.length ? 'Select a finding to inspect its evidence.' : workspace.limitations?.length ? 'Scan inconclusive.' : 'No contract drift found.'}</p>}
          {wf.finding && <button className="primary" disabled={!!wf.busy} onClick={()=>void wf.repair()}>Review correction</button>}
          {wf.scanned && <a href="/api/v1/report" download="workspace-evidence.json">Export evidence</a>}
          {workspace.limitations?.map(note => <p key={note}>{note}</p>)}
          {workspace.examples?.filter(item => !wf.finding || item.id === wf.finding.id).map(item =>
            <button className="quiet" key={item.id} disabled={!!wf.busy}
              onClick={() => void wf.reproduceFixture(item.id)}>Reproduce {item.label}</button>)}
          {wf.runtime ? <section aria-label="Runtime evidence" className="evidence-section">
            <h3>Reproduction {wf.runtime.status}</h3><p>{wf.runtime.reason}</p>
            {wf.runtime.path && <code>{wf.runtime.method} {wf.runtime.path} · {wf.runtime.status_code ?? 'No response'}</code>}
            {wf.runtime.body && <pre>{wf.runtime.body}</pre>}
            <ul>{wf.runtime.assertions.map(a => <li key={a.name}>{a.name}: {String(a.observed)} · {a.passed ? 'Pass' : 'Fail'}</li>)}</ul>
            <small>{wf.runtime.duration_ms} ms · {wf.runtime.execution_id}</small>
          </section> : <p className="fine-print">Runtime unverified.</p>}
        </> : wf.stage === 'protect' ? (
          <ProtectPanel wf={wf} workspace={workspace} />
        ) : !wf.scanned ? (
          <NotScannedPanel wf={wf} />
        ) : !wf.finding ? (
          <FindingsOverview wf={wf} workspace={workspace} />
        ) : (
          <FindingEvidence wf={wf} workspace={workspace} />
        )}
      </div>
    </aside>
  )
}

// -----------------------------------------------------------------------------
// State 1 — Protect
// -----------------------------------------------------------------------------
function ProtectPanel({ wf, workspace }: InspectorProps) {
  const isEmpty = workspace.scenario === 'empty'

  return (
    <>
      <Icon name="shield" size={32} />
      <h3>Keep the repair checked.</h3>
      <p>Preview a repeatable validation run on the current in-memory document.</p>

      <div className="evidence-fact">
        <span>Open findings</span>
        <strong>{wf.scanned ? wf.remaining.length : 'Not scanned'}</strong>
      </div>
      <p className="fine-print">This preview does not create a workflow or run GitHub Actions.</p>

      <button
        className="primary"
        disabled={!!wf.busy || !wf.scanned || isEmpty}
        onClick={() => void wf.runProtection()}
      >
        {wf.busy || 'Run CI simulation'}
      </button>

      {isEmpty && <p>No supported examples; validation remains unverified.</p>}

      {wf.protection && (
        <div className="result">
          <h4 className={wf.protection.passed ? 'success' : 'warning'}>
            {wf.protection.passed ? 'Simulation passed' : 'Simulation failed'}
          </h4>
          <pre>{wf.protection.log}</pre>
        </div>
      )}

      <button className="secondary" onClick={wf.exportReport}>Download mock evidence</button>
    </>
  )
}

// -----------------------------------------------------------------------------
// State 2 — Not scanned yet
// -----------------------------------------------------------------------------
function NotScannedPanel({ wf }: { wf: Workflow }) {
  return (
    <div className="inspector-empty">
      <Icon name="search" size={32} />
      <h3>Start with the document.</h3>
      <p>Run a demo scan, then select an annotation to follow its evidence through the workflow.</p>
      <button className="primary" onClick={() => void wf.scan()} disabled={!!wf.busy}>
        {wf.busy || 'Scan demo'}
      </button>
      <p className="fine-print">
        Two authored rules: endpoint drift and method mismatch. No backend detection runs.
      </p>
    </div>
  )
}

// -----------------------------------------------------------------------------
// State 3 — Scanned, nothing selected
// -----------------------------------------------------------------------------
function FindingsOverview({ wf, workspace }: InspectorProps) {
  const hasOpen = wf.remaining.length > 0

  return (
    <>
      <h3>
        {hasOpen
          ? 'Two examples. Two questions.'
          : workspace.scenario === 'empty'
            ? 'Nothing was checked.'
            : 'No contract drift found.'}
      </h3>
      <p>
        {hasOpen
          ? 'Select a finding in the document to compare it with the contract.'
          : 'This is a mock contract result, not proof of runtime correctness.'}
      </p>

      {workspace.findings.map((item) => (
        <button className="finding-short" key={item.id} onClick={() => wf.selectFinding(item)}>
          <span>{item.rule}</span>
          <strong>{item.title}</strong>
          <Icon name="arrow" />
        </button>
      ))}

      {workspace.scenario !== 'empty' && (
        <p className="fine-print">Simulated coverage: 2 supported HTTP examples.</p>
      )}
    </>
  )
}

// -----------------------------------------------------------------------------
// State 4 — A finding is selected
// -----------------------------------------------------------------------------
function FindingEvidence({ wf, workspace }: InspectorProps) {
  const finding = wf.finding!
  const isResolved = wf.resolved.includes(finding.id)
  const position = workspace.findings.findIndex((item) => item.id === finding.id) + 1

  return (
    <>
      {/* ---------- Header ---------- */}
      <div className="finding-heading">
        <span className={isResolved ? 'success' : 'warning'}>
          {finding.rule} · {isResolved ? 'Repaired' : 'Open'}
        </span>
        <span>Line {finding.line}</span>
      </div>
      <h3>{finding.title}</h3>
      <p>{finding.detail}</p>

      {/* ---------- Docs vs. contract ---------- */}
      <div className="evidence-section">
        <h4>In the documentation</h4>
        <code className="request-line">{isResolved ? finding.after : finding.before}</code>
        <h4>In the OpenAPI contract</h4>
        <code className="request-line contract-line">{finding.contract}</code>
        <button className="inline-link" onClick={() => wf.selectFile(CONTRACT_FILE)}>
          Open contract file <Icon name="arrow" size={14} />
        </button>
      </div>

      {/* ---------- Stage-specific actions ---------- */}
      {wf.stage === 'detect' && <DetectStage wf={wf} isResolved={isResolved} />}
      {wf.stage === 'reproduce' && <ReproduceStage wf={wf} isResolved={isResolved} />}
      {wf.stage === 'repair' && <RepairStage wf={wf} isResolved={isResolved} />}
      {wf.stage === 'verify' && <VerifyStage wf={wf} />}

      {/* ---------- Next finding + counter ---------- */}
      <div className="finding-navigation">
        <button disabled={!!wf.busy} onClick={wf.nextFinding}>
          <span>Next finding</span>
          <Icon name="arrow" size={15} />
        </button>
        <span>
          {position} / {workspace.findings.length}
        </span>
      </div>
    </>
  )
}

type StageProps = { wf: Workflow; isResolved: boolean }

/** Stage 1 — Detect */
function DetectStage({ wf, isResolved }: StageProps) {
  return (
    <>
      <p className="fine-print">
        Detection is a contract comparison. Reproduction asks what the request would return.
      </p>
      <button className="primary" onClick={() => void wf.reproduce()} disabled={!!wf.busy || isResolved}>
        <Icon name="play" size={16} />
        <span>{wf.busy || 'Reproduce example'}</span>
      </button>
      {isResolved && <p className="success">Repaired in memory. Open Verify to inspect the simulated checks.</p>}
    </>
  )
}

/** Stage 2 — Reproduce */
function ReproduceStage({ wf, isResolved }: StageProps) {
  const execution = wf.execution

  return (
    <>
      {execution ? (
        <div className="result">
          <h4 className="warning">
            {execution.status === 'blocked' ? 'Execution blocked' : 'Expected 200 · received 404'}
          </h4>
          <p>{execution.explanation}</p>
          <pre>
            {execution.request}
            {'\n\n'}
            {execution.response}
          </pre>
          <p className="fine-print">Authored response. No HTTP request was sent.</p>
        </div>
      ) : (
        <p>No execution evidence yet. Run the simulated request to inspect the outcome.</p>
      )}

      <button className="secondary" disabled={!!wf.busy || isResolved} onClick={() => void wf.reproduce()}>
        {wf.busy || 'Run simulated request'}
      </button>

      {!isResolved && (
        <button className="primary" disabled={!!wf.busy} onClick={() => void wf.repair()}>
          <span>Review repair</span>
          <Icon name="arrow" />
        </button>
      )}
    </>
  )
}

/** Stage 3 — Repair */
function RepairStage({ wf, isResolved }: StageProps) {
  return (
    <>
      <h4>One request-line change</h4>
      <p>
        The fixture-authored proposal changes only the documentation. You can edit and review it before approval.
      </p>
      <button className="primary" disabled={!!wf.busy || isResolved} onClick={() => void wf.repair()}>
        {wf.busy || 'Review repair'}
      </button>
      {isResolved && <p>Already applied to this preview.</p>}
    </>
  )
}

/** Stage 4 — Verify */
function VerifyStage({ wf }: { wf: Workflow }) {
  if (!wf.verified) {
    return (
      <>
        <h4>No reviewed verification</h4>
        <p>
          Review and approve a documentation patch first. Editing a proposal invalidates its approval and simulation
          result.
        </p>
        <button className="primary" disabled={!!wf.busy} onClick={() => void wf.repair()}>
          Review repair
        </button>
      </>
    )
  }

  return (
    <>
      <h4 className="success">Simulation checks passed</h4>
      <ul className="check-list">
        {wf.verified.checks.map((check) => (
          <li key={check.name}>
            <Icon name="check" size={16} />
            {check.name}
          </li>
        ))}
      </ul>
      <p className="fine-print">
        These are fixture-based outcomes, not an independent verifier. The original failed/blocked evidence is
        retained under Reproduce.
      </p>
      <button className="primary" onClick={() => wf.goToStage('protect')}>
        <span>Preview protection</span>
        <Icon name="arrow" />
      </button>
    </>
  )
}
