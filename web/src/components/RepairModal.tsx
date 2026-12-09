// =============================================================================
// RepairModal.tsx — review, edit, approve, verify and apply a one-line patch.
//
// Flow: edit draft → tick approval → Simulate verification → Apply to preview.
// Editing the draft or toggling approval resets verification (see useWorkflow).
// =============================================================================

import { useState } from 'react'
import { Document } from '../Document'
import type { Finding, Workspace } from '../prototype/types'
import type { Workflow } from '../hooks/useWorkflow'
import { Icon, Modal } from '../ui'

type RepairModalProps = {
  wf: Workflow
  finding: Finding
  file: Workspace['files'][number]
}

export function RepairModal({ wf, finding, file }: RepairModalProps) {
  // Local UI toggle: diff view vs. rendered preview.
  const [preview, setPreview] = useState(false)
  const busy = !!wf.busy

  // File content with the draft line swapped in (for the rendered preview).
  const previewContent = file.content
    .split('\n')
    .map((line, index) => (index === finding.line - 1 ? wf.draft : line))
    .join('\n')

  if (wf.workspace?.snapshot) return <Modal title="Review documentation repair" wide returnFocus={wf.repairReturnFocus} onClose={()=>{if (!busy) wf.setModal(null)}}>
    <div className="repair-meta">{finding.file} · line {finding.line} <span className="mock-label">{wf.proposal?.origin ?? 'Human draft'}</span></div>
    {wf.proposal ? <>
      <pre className="repair-diff">{wf.proposal.diff}</pre>
      <button className="quiet" disabled={busy} onClick={()=>void wf.revisePatch()}>Edit replacement</button>
      <a download href={`/api/v1/patches/${wf.proposal.patch_id}/artifact?kind=diff`}>Download diff</a>{' · '}
      <a download href={`/api/v1/patches/${wf.proposal.patch_id}/artifact?kind=markdown`}>Download candidate</a>
      <label className="checkbox-label"><input type="checkbox" checked={wf.approved} disabled={busy || !!wf.checked} onChange={e=>wf.approve(e.target.checked)}/>I reviewed this exact documentation change.</label>
    </> : <><label htmlFor="replacement">Replacement request</label><input id="replacement" className="code-input" value={wf.draft} disabled={busy} onChange={e=>wf.editDraft(e.target.value)}/>
      <button className="secondary" disabled={busy} onClick={()=>void wf.revisePatch()}>Generate revised diff</button></>}
    {wf.checked && <section role="status"><h3>Verification {wf.checked.status}</h3><p>{wf.checked.static_check}</p><p>{wf.checked.reason}</p>
      {wf.checked.runtime && <p>{wf.checked.runtime.method} {wf.checked.runtime.path} · HTTP {wf.checked.runtime.status_code} · {wf.checked.runtime.assertions.map(a=>a.name+' '+a.observed).join(' · ')}</p>}</section>}
    {wf.error && <p role="alert">{wf.error}</p>}
    <p>Approval applies to this diff and base snapshot. Changes stay in memory.</p>
    <div className="modal-actions"><button disabled={busy} onClick={()=>wf.setModal(null)}>Close review</button>
      {wf.checked?.status==='passed' ? <button className="primary" disabled={busy} onClick={()=>void wf.useCandidate()}>Use verified version</button> :
      <button className="primary" disabled={busy || !wf.proposal || !wf.approved} onClick={()=>void wf.reviewCandidate()}>{wf.busy || 'Approve and verify'}</button>}</div>
  </Modal>

  return (
    <Modal
      title="Review documentation repair"
      wide
      returnFocus={wf.repairReturnFocus}
      onClose={() => { if (!busy) wf.setModal(null) }}
    >
      <div className="repair-meta">
        <span>{finding.file} · line {finding.line}</span>
        <span className="mock-label">Fixture-authored</span>
      </div>
      <p>
        A one-line documentation change. Approval and verification below are simulated; nothing is written to a
        repository.
      </p>

      {/* ---------- Diff / preview toggle ---------- */}
      <div className="view-switch">
        <button aria-pressed={!preview} onClick={() => setPreview(false)}>Diff</button>
        <button aria-pressed={preview} onClick={() => setPreview(true)}>Rendered preview</button>
      </div>

      {preview ? (
        <div className="patch-preview">
          <Document
            file={{ ...file, content: previewContent }}
            findings={[]}
            resolved={[]}
            selected={null}
            onSelect={() => {}}
            onFile={(path) => {
              wf.setModal(null)
              wf.selectFile(path)
            }}
          />
        </div>
      ) : (
        <div className="repair-diff">
          <div className="diff-file">@@ line {finding.line} · documentation only @@</div>
          <div className="removed"><span>−</span><code>{finding.before}</code></div>
          <div className="added"><span>+</span><code>{wf.draft || '(empty request line)'}</code></div>
        </div>
      )}

      {/* ---------- Editable proposal ---------- */}
      <label htmlFor="request-line">Proposed request line</label>
      <input
        id="request-line"
        className="code-input"
        value={wf.draft}
        disabled={busy}
        onChange={(event) => wf.editDraft(event.target.value)}
      />
      <p className="fine-print">
        Editing clears approval and verification. Try an incorrect path to inspect the failure state.
      </p>

      {/* ---------- Explicit human approval ---------- */}
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={wf.approved}
          disabled={busy}
          onChange={(event) => wf.approve(event.target.checked)}
        />
        <span>I reviewed this exact documentation change.</span>
      </label>

      {/* ---------- Verification result ---------- */}
      {wf.verification && (
        <div className="verification-result" role="status">
          <h3 className={wf.verification.passed ? 'success' : 'warning'}>
            {wf.verification.passed ? 'Simulated verification passed' : 'Simulated verification failed'}
          </h3>
          <ul className="check-list">
            {wf.verification.checks.map((check) => (
              <li key={check.name}>
                <Icon name={check.passed ? 'check' : 'close'} size={16} />
                <span>{check.passed ? 'Pass' : 'Fail'} · {check.name}</span>
              </li>
            ))}
          </ul>
          <p>No independent verifier or API request ran.</p>
        </div>
      )}

      {/* ---------- Actions ---------- */}
      <div className="modal-actions">
        <button className="secondary" onClick={() => wf.setModal(null)} disabled={busy}>
          Cancel review
        </button>
        {wf.verification?.passed ? (
          <button className="primary" disabled={busy || !wf.approved} onClick={wf.applyRepair}>
            <span>Apply to preview</span>
            <Icon name="check" />
          </button>
        ) : (
          <button className="primary" disabled={busy || !wf.approved} onClick={() => void wf.verify()}>
            <span>{wf.busy || 'Simulate verification'}</span>
            {!busy && <Icon name="arrow" />}
          </button>
        )}
      </div>
    </Modal>
  )
}
