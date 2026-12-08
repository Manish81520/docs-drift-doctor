// =============================================================================
// Diagnostics.tsx — list of drift findings with a rule/status filter.
// Shown in the workspace center pane when the "Diagnostics" tab is active.
// =============================================================================

import type { Finding, Workspace } from '../prototype/types'
import { Icon } from '../ui'

type DiagnosticsProps = {
  workspace: Workspace
  scanned: boolean
  resolved: string[]                         // finding ids repaired in memory
  ruleFilter: string                         // 'all' | 'open' | 'repaired' | rule id (e.g. 'DD001')
  onRuleFilterChange: (value: string) => void
  busy: boolean
  onScan: () => void
  onSelect: (finding: Finding) => void
}

export function Diagnostics({
  workspace,
  scanned,
  resolved,
  ruleFilter,
  onRuleFilterChange,
  busy,
  onScan,
  onSelect,
}: DiagnosticsProps) {
  // Findings that match the current filter.
  const filtered = workspace.findings.filter(
    (item) =>
      ruleFilter === 'all' ||
      ruleFilter === item.rule ||
      (ruleFilter === 'open' && !resolved.includes(item.id)) ||
      (ruleFilter === 'repaired' && resolved.includes(item.id)),
  )

  return (
    <section className="diagnostics">
      <h1>Diagnostics</h1>
      <p>{workspace.snapshot ? 'Findings from the pinned OpenAPI contract.' : 'Contract drift in the bundled documentation. All findings are authored fixtures.'}</p>

      {workspace.limitations?.map(note => <p key={note}>{note}</p>)}
      {/* ---------- Filter ---------- */}
      <label htmlFor="diagnostic-filter">Filter findings</label>
      <select
        id="diagnostic-filter"
        value={ruleFilter}
        onChange={(event) => onRuleFilterChange(event.target.value)}
      >
        <option value="all">All findings</option>
        <option value="open">Open only</option>
        {!workspace.snapshot && <option value="repaired">Repaired in simulation</option>}
        <option value="DD001">DD001 · Endpoint</option>
        <option value="DD002">DD002 · Method</option>
      </select>

      {!scanned ? (
        // ---------- Not scanned yet ----------
        <div className="empty-state">
          <Icon name="search" size={28} />
          <h2>No scan yet</h2>
          <p>{workspace.snapshot ? 'Compare the guide with its pinned contract.' : 'Run the demo scan to inspect the two supported rules.'}</p>
          <button onClick={onScan} disabled={busy}>{workspace.snapshot ? 'Scan fixture' : 'Scan demo'}</button>
        </div>
      ) : filtered.length ? (
        // ---------- Findings list ----------
        <div className="finding-list">
          {filtered.map((item) => {
            const isResolved = resolved.includes(item.id)
            return (
              <button key={item.id} onClick={() => onSelect(item)}>
                <span className={isResolved ? 'success' : 'warning'}>
                  <Icon name={isResolved ? 'check' : 'alert'} />
                  {item.rule}
                </span>
                <strong>{item.title}</strong>
                <small>
                  {item.file}:{item.line} · {isResolved ? 'Repaired in simulation' : 'Open'}
                </small>
                <Icon name="arrow" />
              </button>
            )
          })}
        </div>
      ) : (
        // ---------- No results (empty scenario or filter) ----------
        <div className="empty-state">
          <Icon name="check" size={28} />
          <h2>{workspace.scenario === 'empty' ? 'No supported examples' : 'No matching findings'}</h2>
          <p>
            {workspace.scenario === 'empty'
              ? 'Zero examples checked. This is not a verified document.'
              : 'This filter has no results. A clean contract scan does not prove runtime correctness.'}
          </p>
          {ruleFilter !== 'all' && (
            <button onClick={() => onRuleFilterChange('all')}>Clear filter</button>
          )}
        </div>
      )}
    </section>
  )
}
