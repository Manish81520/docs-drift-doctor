// =============================================================================
// ConnectModal.tsx — "Preview repository connection" form.
// The URL is only used as a label; the bundled demo always loads.
// =============================================================================

import { useRef, useState, type FormEvent } from 'react'
import { GITHUB_REPO_PATTERN } from '../lib/constants'
import { Icon, Modal } from '../ui'

type ConnectModalProps = {
  busy: string                        // loading label ('' when idle)
  error: string
  onSubmit: (repoName: string) => void // receives "owner/repo"
  onClose: () => void
}

export function ConnectModal({ busy, error, onSubmit, onClose }: ConnectModalProps) {
  // Local form state — resets each time the modal opens.
  const [repo, setRepo] = useState('https://github.com/example/widget-api')
  const [repoError, setRepoError] = useState('')
  const repoRef = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!GITHUB_REPO_PATTERN.test(repo)) {
      setRepoError('Enter a public repository URL: https://github.com/owner/repository')
      repoRef.current?.focus()
      return
    }
    setRepoError('')
    // Use "owner/repo" as the workspace label.
    onSubmit(repo.replace('https://github.com/', '').replace(/\/$/, ''))
  }

  return (
    <Modal title="Preview repository connection" onClose={() => { if (!busy) onClose() }}>
      <p>
        Try the connection experience with a public GitHub URL. The URL is used as a label only; the bundled widget
        demo will load.
      </p>
      <p className="simulation-note">No network request, clone, authentication or repository change.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="repository-url">Public repository URL</label>
        <input
          id="repository-url"
          ref={repoRef}
          value={repo}
          onChange={(event) => setRepo(event.target.value)}
          aria-invalid={!!repoError}
          aria-describedby="repository-help"
          disabled={!!busy}
        />
        <p id="repository-help" className={repoError ? 'error-message' : 'fine-print'}>
          {repoError || 'Preview only. Public GitHub ingestion is a future P1 integration.'}
        </p>

        {error && <p role="alert" className="error-message">{error}</p>}

        <button className="primary" disabled={!!busy}>
          <span>{busy || 'Load mock repository'}</span>
          {!busy && <Icon name="arrow" />}
        </button>
      </form>
    </Modal>
  )
}
