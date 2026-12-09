// =============================================================================
// WorkspaceHeader.tsx — repo title bar + workflow stage bar (journey).
// =============================================================================

import { stageNames, stages } from '../lib/constants'
import type { Stage } from '../prototype/types'
import { Icon } from '../ui'

type WorkspaceHeaderProps = {
  repoName: string
  stage: Stage
  canRepair: boolean
  canReview: boolean
  real?: boolean
  busy: boolean
  onStage: (stage: Stage) => void
  onSwitchDemo: () => void
}

export function WorkspaceHeader({ real, canRepair, canReview, repoName, stage, busy, onStage, onSwitchDemo }: WorkspaceHeaderProps) {
  return (
    <>
      {/* ---------- Repo title bar ---------- */}
      <div className="workspace-top">
        <div className="repo-title">
          <Icon name="branch" />
          <strong>{repoName}</strong>
          <span className="muted">/ documentation</span>
        </div>
        <button className="quiet" disabled={busy} onClick={onSwitchDemo}>
          Switch demo
        </button>
      </div>

      {/* ---------- Workflow stage bar ---------- */}
      <nav className="journey" aria-label="Workflow stages">
        {stages.map((item, index) => (
          <button
            key={item}
            disabled={busy || (real && (item === 'protect' || (item === 'repair' && !canRepair) || (item === 'verify' && !canReview)))}
            aria-current={stage === item ? 'step' : undefined}
            className={stage === item ? 'current' : ''}
            onClick={() => onStage(item)}
          >
            <span className="step-number">{index + 1}</span>
            {stageNames[item]}
            <span className="step-line" />
          </button>
        ))}
      </nav>
    </>
  )
}
