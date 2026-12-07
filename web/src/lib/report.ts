// =============================================================================
// report.ts — builds and downloads the simulated evidence report (JSON).
// =============================================================================

import type { Execution, Verification, Workspace } from '../prototype/types'

export type ReportInput = {
  workspace: Workspace | null
  scanned: boolean
  resolved: string[]
  executions: Record<string, Execution>
  verifications: Record<string, Verification>
  protection: { passed: boolean; log: string } | null
}

/** Triggers a browser download of the session report. Nothing is uploaded. */
export function downloadReport({ workspace, scanned, resolved, executions, verifications, protection }: ReportInput) {
  const report = {
    mode: 'SIMULATION ONLY',
    repository: workspace?.name,
    scanned,
    findings: workspace?.findings,
    repaired: resolved,
    executions,
    verifications,
    ciPreview: protection,
    limitations:
      'Authored fixtures; no real detection, execution, independent verification, repository access or CI run.',
  }

  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'docs-drift-doctor-SIMULATED-report.json'
  link.click()

  // Release the object URL once the download has started.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
