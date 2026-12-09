// =============================================================================
// useWorkflow.ts — all app state and actions in one hook.
//
// App.tsx calls this once and passes the result (or pieces of it) down.
// Components stay presentational; every state change happens here.
// =============================================================================

import { useEffect, useRef, useState } from 'react'
import { DEFAULT_FILE, isMobile } from '../lib/constants'
import { bootstrapFixture, protectFixture, advancePatch, proposePatch, revokePatch, verifyPatch, type Patch, type Verified, executeFixture, type RuntimeEvidence, openFixture, scanFixture } from '../lib/scanProvider'
import { mockProvider } from '../prototype/provider'
import type { Execution, Finding, Scenario, Stage, Verification, Workspace } from '../prototype/types'
import { downloadReport } from '../lib/report'

export type Screen = 'splash' | 'welcome' | 'workspace'
export type View = 'document' | 'diagnostics'
export type ModalName = 'connect' | 'service' | 'repair' | 'files' | null
export type Protection = { passed: boolean; log: string }

export function useWorkflow() {
  // ---------------------------------------------------------------------------
  // Navigation state
  // ---------------------------------------------------------------------------
  const [screen, setScreen] = useState<Screen>('splash')
  const [view, setView] = useState<View>('document')            // center pane tab
  const [source, setSource] = useState(false)                   // rendered vs. raw markdown
  const [stage, setStage] = useState<Stage>('detect')           // current workflow stage
  const [mobileEvidence, setMobileEvidence] = useState(false)   // mobile: inspector replaces document
  const [modal, setModal] = useState<ModalName>(null)

  // ---------------------------------------------------------------------------
  // Workspace / data state
  // ---------------------------------------------------------------------------
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [scenario, setScenario] = useState<Scenario>('drifted')
  const [filePath, setFilePath] = useState(DEFAULT_FILE)
  const [runtime, setRuntime] = useState<RuntimeEvidence | null>(null)
  const [selected, setSelected] = useState<string | null>(null) // selected finding id
  const [scanned, setScanned] = useState(false)
  const [resolved, setResolved] = useState<string[]>([])        // finding ids repaired in memory
  const [executions, setExecutions] = useState<Record<string, Execution>>({})
  const [verifications, setVerifications] = useState<Record<string, Verification>>({})
  const [protection, setProtection] = useState<Protection | null>(null)

  // ---------------------------------------------------------------------------
  // Filters
  // ---------------------------------------------------------------------------
  const [fileFilter, setFileFilter] = useState('')
  const [ruleFilter, setRuleFilter] = useState('all')

  // ---------------------------------------------------------------------------
  // Feedback (loading label, errors, toast)
  // ---------------------------------------------------------------------------
  const [busy, setBusy] = useState('Connecting to local backend…') // non-empty = action running; also used as button label
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // ---------------------------------------------------------------------------
  // Repair review state (needed by verify/apply, so it lives here)
  // ---------------------------------------------------------------------------
  const [proposal,setProposal] = useState<Patch|null>(null)
  const [checked,setChecked] = useState<Verified|null>(null)
  const [draft, setDraft] = useState('')                        // proposed request line
  const [approved, setApproved] = useState(false)               // "I reviewed" checkbox
  const [verification, setVerification] = useState<Verification | null>(null)

  // ---------------------------------------------------------------------------
  // Refs (focus management)
  // ---------------------------------------------------------------------------
  const repairTrigger = useRef<HTMLElement | null>(null) // refocused when repair modal closes

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------

  // Auto-dismiss toast notices after 8 seconds.
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 8000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  // Leave the splash once fixtures have actually loaded (no artificial delay).
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timer = window.setTimeout(()=>controller.abort(),5000)
    void bootstrapFixture(controller.signal).then(() => {
      if (active) setScreen('welcome')
    }).catch(()=>{if (active) setError('Local backend unavailable. Retry startup or enter the mock preview.')}).finally(()=>{window.clearTimeout(timer); if(active) setBusy('')})
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  // ---------------------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------------------
  const finding = workspace?.findings.find((item) => item.id === selected)
  const file = workspace?.files.find((item) => item.path === filePath)
  const remaining = workspace?.findings.filter((item) => !resolved.includes(item.id)) ?? []
  const execution = finding ? executions[finding.id] : undefined
  const verified = finding ? verifications[finding.id] : undefined

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** Runs an async action with a busy label and shared error handling. */
  async function perform(label: string, action: () => Promise<void>) {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This preview could not finish. Please retry.')
    } finally {
      setBusy('')
    }
  }

  /** Switches screens and moves focus to the main region. */
  function navigate(next: 'welcome' | 'workspace') {
    setScreen(next)
    setMobileEvidence(false)
    requestAnimationFrame(() => document.getElementById('main')?.focus())
  }

  // ---------------------------------------------------------------------------
  // Actions — workspace lifecycle
  // ---------------------------------------------------------------------------

  /** Loads the chosen mock scenario and resets all workflow state. */
  async function openDemo(name?: string, fixture?: 'broken'|'clean') {
    if (busy || (workspace && fixture && !window.confirm('Replace the current workspace?'))) return
    await perform(fixture ? 'Loading pinned fixture…' : 'Loading mock repository…', async () => {
      setRuntime(null)
      setWorkspace(null)
      setScanned(false)
      setSelected(null)
      const next = fixture ? await openFixture(fixture) : await mockProvider.open(scenario, name)

      // Reset data
      setWorkspace(next)
      setScanned(false)
      setSelected(null)
      setResolved([])
      setExecutions({})
      setVerifications({})
      setProtection(null)

      // Reset UI
      setFilePath(fixture ? next.files[0]!.path : DEFAULT_FILE)
      setStage('detect')
      setView('document')
      setSource(false)
      setFileFilter('')
      setRuleFilter('all')
      setModal(null)

      navigate('workspace')
      setNotice(fixture ? 'Pinned fixture loaded.' : 'Mock repository loaded. Run the demo scan to find drift.')
    })
  }

  /** Selects a finding: opens its file and shows its evidence. */
  function selectFinding(item: Finding) {
    if (busy) return
    setRuntime(null)
    setSelected(item.id)
    setFilePath(item.file)
    setStage('detect')
    setView('document')
    if (!workspace?.snapshot) setSource(false)
    setMobileEvidence(isMobile())

    requestAnimationFrame(() => {
      // Mobile: focus the inspector panel. Desktop: scroll the annotation into view.
      if (isMobile()) document.querySelector<HTMLElement>('.inspector')?.focus()
      else document.getElementById(`finding-${item.id}`)?.scrollIntoView({ block: 'center' })
    })
  }

  /** Opens a file from the explorer (or from a link inside a document). */
  function selectFile(path: string) {
    if (busy) return
    if (!workspace?.files.some((item) => item.path === path)) {
      setError('This file is not included in the mock repository. Select a file from the explorer.')
      return
    }
    setFilePath(path)
    setView('document')
    setSource(false)
    setMobileEvidence(false)
    setModal(null)
    requestAnimationFrame(() => document.getElementById('main')?.focus())
  }

  /** Jumps to a workflow stage (mobile also shows the inspector). */
  function goToStage(next: Stage) {
    if (busy || (workspace?.snapshot && next !== 'detect' && next !== 'reproduce' && next !== 'protect')) return
    setStage(next)
    setMobileEvidence(isMobile())
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.inspector')?.focus())
  }

  /** Mobile: hide the inspector and refocus the selected annotation. */
  function closeEvidence() {
    setMobileEvidence(false)
    requestAnimationFrame(() =>
      (document.querySelector<HTMLButtonElement>(`#finding-${selected} button`) ?? document.getElementById('main'))?.focus(),
    )
  }

  /** Moves to the next finding (wraps around). */
  function nextFinding() {
    if (!workspace || !finding) return
    const index = workspace.findings.findIndex((item) => item.id === finding.id)
    const next = workspace.findings[(index + 1) % workspace.findings.length]
    if (next) selectFinding(next)
  }

  // ---------------------------------------------------------------------------
  // Actions — workflow stages
  // ---------------------------------------------------------------------------

  /** Stage 1 — Detect: simulated scan of bundled examples. */
  async function scan() {
    if (!workspace) return
    await perform('Scanning bundled examples…', async () => {
      if (workspace.snapshot) {
        setScanned(false)
        setSelected(null)
        setRuntime(null)
        setWorkspace({...workspace, findings: [], limitations: [], scanId: undefined, examples: []})
        const report = await scanFixture(workspace.snapshot)
        setWorkspace({...workspace, ...report})
        setScanned(true)
        return
      }
      await mockProvider.scan(workspace)
      setScanned(true)
      setStage('detect')
      setNotice(
        workspace.scenario === 'empty'
          ? 'Simulation: no supported examples. Nothing was verified.'
          : `Simulation: ${remaining.length} open findings in two supported examples.`,
      )
    })
  }

  /** Stage 2 — Reproduce: simulated execution of the documented request. */
  async function reproduce() {
    if (workspace?.snapshot || !finding) return
    setStage('reproduce')
    await perform('Simulating controlled execution…', async () => {
      const result = await mockProvider.execute(finding)
      setExecutions((current) => ({ ...current, [finding.id]: result }))
      setNotice(`Simulated execution ${result.status}. No request was sent.`)
    })
  }

  async function reproduceFixture(id: string) {
    if (!workspace?.scanId || busy) return
    setRuntime(null)
    setStage('reproduce')
    await perform('Checking local example…', async () => {
      setRuntime(await executeFixture(workspace.scanId!, id))
    })
  }

  /** Stage 3 — Repair: fetch a proposed patch and open the review modal. */
  async function repair() {
    if (workspace?.scanId && finding) {
      repairTrigger.current = document.activeElement as HTMLElement
      const id = workspace.scanId
      await perform('Preparing documentation diff…', async () => {
        const patch = await proposePatch(id,finding.id)
        setProposal(patch); setDraft(patch.replacement); setChecked(null); setApproved(false)
        setStage('repair'); setModal('repair')
      })
      return
    }
    if (workspace?.snapshot || !finding) return
    repairTrigger.current = document.activeElement as HTMLElement
    await perform('Preparing fixture-authored patch…', async () => {
      setDraft(await mockProvider.propose(finding))
      setApproved(false)
      setVerification(null)
      setStage('repair')
      setModal('repair')
    })
  }

  /** Editing the draft invalidates approval and any previous verification. */
  function editDraft(value: string) {
    setDraft(value)
    setApproved(false)
    setVerification(null)
  }

  /** Toggling approval also clears the previous verification. */
  function approve(value: boolean) {
    setApproved(value)
    setVerification(null)
  }

  /** Stage 4 — Verify: simulated check of the approved draft. */
  async function verify() {
    if (workspace?.snapshot || !finding || !approved) return
    await perform('Simulating a fresh verification…', async () => {
      const result = await mockProvider.verify(finding, draft)
      setVerification(result)
      setStage('verify')
      setNotice(
        result.passed
          ? 'Simulation checks passed. You may apply this change to the in-memory preview.'
          : 'Simulation checks failed. Review the request line and approve it again.',
      )
    })
  }

  /** Applies a verified draft to the in-memory document (never to a real repo). */
  function applyRepair() {
    // Guard: only apply the exact draft that was approved and passed verification.
    if (!finding || !workspace || workspace.snapshot || !approved || !verification?.passed || verification.candidate !== draft) return

    setWorkspace({
      ...workspace,
      files: workspace.files.map((item) => {
        if (item.path !== finding.file) return item
        const lines = item.content.split('\n')
        lines[finding.line - 1] = draft
        return { ...item, content: lines.join('\n') }
      }),
    })
    setResolved((current) => [...current, finding.id])
    setVerifications((current) => ({ ...current, [finding.id]: verification }))
    setProtection(null) // previous CI simulation is now stale
    setModal(null)
    setNotice('Documentation updated in memory only. No repository files were changed.')
  }

  async function revisePatch() {
    if (!workspace?.scanId || !finding) return
    const scanId=workspace.scanId
    await perform('Updating review…',async()=>{
      if (proposal) {
        await revokePatch(proposal.patch_id)
        setProposal(null); setChecked(null); setApproved(false)
      } else {
        setProposal(await proposePatch(scanId,finding.id,draft))
      }
    })
  }
  async function reviewCandidate() {
    if (!approved || !proposal) return
    await perform('Verifying candidate…',async()=>{setChecked(await verifyPatch(proposal)); setStage('verify')})
  }
  async function useCandidate() {
    if (!workspace || checked?.status!=='passed' || !approved) return
    await perform('Advancing snapshot…',async()=>{
      setProtection(null); setWorkspace(await advancePatch(checked,workspace))
      setRuntime(null); setSelected(null); setChecked(null); setProposal(null); setApproved(false)
      setModal(null); setStage('detect'); setMobileEvidence(false); setView('document')
      setNotice('Verified documentation loaded in memory.')
    })
  }

  /** Stage 5 — Protect: simulated CI run on the current in-memory docs. */
  async function runProtection() {
    if (workspace?.snapshot) {
      const id=workspace.snapshot
      setProtection(null)
      await perform('Validating this snapshot…', async()=>{
        const result=await protectFixture(id)
        setProtection({passed:result.exit_code===0,log:`Local validator exit ${result.exit_code}. ${result.executions.length} execution records. See exported evidence for each assertion.`})
      })
      return
    }
    await perform('Simulating CI validation…', async () => {
      const result = await mockProvider.protect(remaining.length)
      setProtection(result)
      setNotice(result.passed ? 'Simulated CI passed. No real CI job ran.' : 'Simulated CI failed: documentation drift remains.')
    })
  }

  /** Downloads the JSON evidence report. */
  function exportReport() {
    if (workspace?.snapshot) return
    downloadReport({ workspace, scanned, resolved, executions, verifications, protection })
    setNotice('Simulated evidence report downloaded.')
  }

  // Keep DOM refs private to the hook; components only receive an event callback.
  function repairReturnFocus(): HTMLElement | null {
    return repairTrigger.current?.isConnected
      ? repairTrigger.current
      : document.querySelector('.inspector .primary')
  }

  return {
    // state
    screen, view, source, stage, mobileEvidence, modal,
    workspace, scenario, filePath, selected, scanned, resolved, protection,
    fileFilter, ruleFilter, busy, error, notice,
    draft, approved, verification, proposal, checked, revisePatch, reviewCandidate, useCandidate,
    // derived
    finding, file, remaining, execution, verified,
    repairReturnFocus,
    // setters exposed for simple UI toggles
    setScreen, setView, setSource, setModal, setScenario, setFileFilter, setRuleFilter, setError,
    // actions
    navigate, openDemo, selectFinding, selectFile, goToStage, closeEvidence, nextFinding,
    scan, reproduce, reproduceFixture, runtime, repair, editDraft, approve, verify, applyRepair, runProtection, exportReport,
  }
}

/** Everything the hook returns — handy as a prop type. */
export type Workflow = ReturnType<typeof useWorkflow>
