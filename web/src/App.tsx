// =============================================================================
// App.tsx — Docs Drift Doctor (interactive prototype)
//
// Screens:   splash → welcome → workspace
// Workflow:  Detect → Reproduce → Repair → Verify → Protect
//
// This file is layout only. State and actions live in useWorkflow.ts;
// each screen, pane and modal is its own component.
// Everything runs against bundled mock fixtures — no real repo, HTTP or CI.
// =============================================================================

import { ConnectModal } from './components/ConnectModal'
import { Diagnostics } from './components/Diagnostics'
import { Document } from './Document'
import { Explorer } from './components/Explorer'
import { Inspector } from './components/Inspector'
import { Masthead } from './components/Masthead'
import { RepairModal } from './components/RepairModal'
import { ServiceStatus } from './ServiceStatus'
import { Splash } from './components/Splash'
import { Welcome } from './components/Welcome'
import { WorkspaceHeader } from './components/WorkspaceHeader'
import { Icon, Modal } from './ui'
import { useWorkflow } from './hooks/useWorkflow'

export function App() {
  const wf = useWorkflow()
  const { workspace, busy } = wf
  const repairFile = wf.modal === 'repair'
    ? workspace?.files.find((item) => item.path === wf.finding?.file)
    : undefined

  // ---------- Splash ----------
  if (wf.screen === 'splash') return <Splash busy={wf.busy} error={wf.error} onEnter={() => wf.navigate('welcome')} />

  // File explorer — rendered in the sidebar and in the "Files" modal.
  const explorer = (
    <Explorer
      workspace={workspace}
      filePath={wf.filePath}
      fileFilter={wf.fileFilter}
      onFilterChange={wf.setFileFilter}
      onSelectFile={wf.selectFile}
      scanned={wf.scanned}
      openCount={wf.remaining.length}
    />
  )

  return (
    <>
      <Masthead real={!!workspace?.snapshot && wf.screen === 'workspace'}
        busy={!!busy}
        mobileEvidence={wf.screen === 'workspace' && wf.mobileEvidence}
        onHome={() => wf.navigate('welcome')}
        onServiceStatus={() => wf.setModal('service')}
      />

      {wf.screen === 'welcome' ? (
        // ======================= Welcome =======================
        <Welcome
          scenario={wf.scenario}
          onScenarioChange={(value) => {
            wf.setScenario(value)
            wf.setError('')
          }}
          busy={busy}
          error={wf.error}
          hasWorkspace={!!workspace}
          onFixture={id => void wf.openDemo(undefined, id)}
          onOpenDemo={() => void wf.openDemo()}
          onConnect={() => wf.setModal('connect')}
          onResume={() => wf.navigate('workspace')}
          onPreviewSplash={() => wf.setScreen('splash')}
        />
      ) : (
        workspace && (
          // ======================= Workspace =======================
          <>
            <WorkspaceHeader
              real={!!workspace.snapshot}
              canRepair={!!wf.finding}
              canReview={!!wf.proposal && wf.proposal.example_id===wf.finding?.id && workspace.scanId===wf.proposal.scan_id}
              repoName={workspace.name}
              stage={wf.stage}
              busy={!!busy}
              onStage={stage => {
                if (workspace.snapshot && stage==='repair') void wf.repair()
                else if (workspace.snapshot && stage==='verify') wf.setModal('repair')
                else wf.goToStage(stage)
              }}
              onSwitchDemo={() => wf.navigate('welcome')}
            />

            <div className="workspace-grid">
              {/* ----- Left: file explorer (hidden < 1200px) ----- */}
              <aside className="explorer">{explorer}</aside>

              {/* ----- Center: document / diagnostics ----- */}
              <main
                tabIndex={-1}
                id="main"
                className={`document-pane ${wf.mobileEvidence ? 'mobile-hidden' : ''}`}
              >
                {/* Toolbar: files toggle, view tabs, scan button */}
                <div className="document-toolbar">
                  <button className="quiet files-toggle" onClick={() => wf.setModal('files')}>
                    <Icon name="folder" />
                    <span>Files</span>
                  </button>

                  <div className="view-switch" aria-label="Workspace view">
                    <button aria-pressed={wf.view === 'document'} onClick={() => wf.setView('document')}>
                      Document
                    </button>
                    <button aria-pressed={wf.view === 'diagnostics'} onClick={() => wf.setView('diagnostics')}>
                      Diagnostics {wf.scanned && <span>{wf.remaining.length}</span>}
                    </button>
                  </div>

                  <button className="quiet scan-button" onClick={() => void wf.scan()} disabled={!!busy}>
                    <Icon name="search" size={16} />
                    <span>{busy || (workspace.snapshot ? (wf.scanned ? 'Rescan fixture' : 'Scan fixture') : (wf.scanned ? 'Rescan demo' : 'Scan demo'))}</span>
                  </button>
                </div>

                {wf.view === 'document' && wf.file ? (
                  // Document view
                  <>
                    <div className="document-meta">
                      <span>
                        <Icon name="file" size={15} />
                        {wf.file.path}
                      </span>
                      {wf.file.kind === 'json' ? <span>JSON source</span> : (
                        <div className="view-switch small">
                          <button aria-pressed={!wf.source} onClick={() => wf.setSource(false)}>Rendered</button>
                          <button aria-pressed={wf.source} onClick={() => wf.setSource(true)}>Source</button>
                        </div>
                      )}
                    </div>
                    <Document
                      file={wf.file}
                      findings={wf.scanned ? workspace.findings : []}
                      resolved={wf.resolved}
                      selected={wf.selected}
                      onSelect={wf.selectFinding}
                      onFile={wf.selectFile}
                      source={wf.source}
                    />
                  </>
                ) : (
                  // Diagnostics view
                  <Diagnostics
                    workspace={workspace}
                    scanned={wf.scanned}
                    resolved={wf.resolved}
                    ruleFilter={wf.ruleFilter}
                    onRuleFilterChange={wf.setRuleFilter}
                    busy={!!busy}
                    onScan={() => void wf.scan()}
                    onSelect={wf.selectFinding}
                  />
                )}
              </main>

              {/* ----- Right: evidence inspector ----- */}
              <Inspector wf={wf} workspace={workspace} />
            </div>

            {/* ----- Status bar ----- */}
            <div className="workspace-status">
              <span>
                {workspace.snapshot ? (wf.scanned ? `${wf.remaining.length} contract findings` : 'Static analysis') : wf.scanned
                  ? `${wf.remaining.length} open · ${wf.resolved.length} repaired in simulation`
                  : 'Ready to scan mock data'}
              </span>
              <span>Session-only changes</span>
            </div>
          </>
        )
      )}

      {/* ======================= Global toast ======================= */}
      <div className={`announcement ${wf.notice || busy ? 'visible' : ''}`} role="status" aria-live="polite">
        {busy || wf.notice}
      </div>

      {/* ======================= Global error (workspace only) ======================= */}
      {wf.screen === 'workspace' && wf.error && (
        <div className="global-error" role="alert">
          {wf.error}
          <button onClick={() => wf.setError('')} aria-label="Dismiss error">
            <Icon name="close" />
          </button>
        </div>
      )}

      {/* ======================= Modals ======================= */}
      {wf.modal === 'service' && (
        <Modal title="Service status" onClose={() => wf.setModal(null)}>
          <ServiceStatus />
        </Modal>
      )}

      {wf.modal === 'files' && (
        <Modal title="Repository files" onClose={() => wf.setModal(null)}>
          {explorer}
        </Modal>
      )}

      {wf.modal === 'connect' && (
        <ConnectModal
          busy={busy}
          error={wf.error}
          onSubmit={(name) => void wf.openDemo(name)}
          onClose={() => wf.setModal(null)}
        />
      )}

      {wf.modal === 'repair' && wf.finding && repairFile && (
        <RepairModal wf={wf} finding={wf.finding} file={repairFile} />
      )}
    </>
  )
}
