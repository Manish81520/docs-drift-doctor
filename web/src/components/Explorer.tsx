// =============================================================================
// Explorer.tsx — repository file list with search.
// Used in the desktop sidebar and inside the mobile/tablet "Files" modal.
// =============================================================================

import { DEFAULT_FILE } from '../lib/constants'
import type { Workspace } from '../prototype/types'
import { Icon } from '../ui'

type ExplorerProps = {
  workspace: Workspace | null
  filePath: string              // currently open file
  fileFilter: string
  onFilterChange: (value: string) => void
  onSelectFile: (path: string) => void
  scanned: boolean
  openCount: number             // open findings (badge on the quickstart guide)
}

export function Explorer({
  workspace,
  filePath,
  fileFilter,
  onFilterChange,
  onSelectFile,
  scanned,
  openCount,
}: ExplorerProps) {
  const files = workspace?.files ?? []
  const visibleFiles = files.filter((item) => item.path.toLowerCase().includes(fileFilter.toLowerCase()))

  return (
    <>
      <div className="pane-label">
        <h2>Repository</h2>
        <span className="muted">{files.length} files</span>
      </div>

      {/* ---------- File search ---------- */}
      <label className="search-label" htmlFor="file-search">Find a file</label>
      <div className="search-field">
        <Icon name="search" size={15} />
        <input
          id="file-search"
          value={fileFilter}
          onChange={(event) => onFilterChange(event.target.value)}
          placeholder="Filter files…"
        />
      </div>

      {/* ---------- File list ---------- */}
      <nav className="file-tree" aria-label="Repository files">
        {visibleFiles.map((item) => (
          <button
            key={item.path}
            className={filePath === item.path ? 'active' : ''}
            aria-current={filePath === item.path ? 'page' : undefined}
            onClick={() => onSelectFile(item.path)}
          >
            <Icon name="file" size={16} />
            <span>{item.path}</span>
            {/* Open-finding badge on the quickstart guide */}
            {scanned && (workspace?.snapshot ? item.kind === 'markdown' : item.path === DEFAULT_FILE) && openCount > 0 && (
              <span className="file-count">{openCount}</span>
            )}
          </button>
        ))}
      </nav>

      {/* ---------- Empty filter result ---------- */}
      {workspace && visibleFiles.length === 0 && (
        <p className="empty-small">
          No matching files.
          <button className="inline-link" onClick={() => onFilterChange('')}>Clear filter</button>
        </p>
      )}

      <div className="repo-note">
        <Icon name="branch" size={16} />
        <span>
          Bundled fixture<br />
          <small>No repository access</small>
        </span>
      </div>
    </>
  )
}
