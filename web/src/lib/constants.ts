// =============================================================================
// constants.ts — static configuration shared across the app.
// =============================================================================

import type { Scenario, Stage } from '../prototype/types'

/** Ordered workflow stages shown in the journey bar. */
export const stages: Stage[] = ['detect', 'reproduce', 'repair', 'verify', 'protect']

/** Display names for each workflow stage. */
export const stageNames: Record<Stage, string> = {
  detect: 'Detect',
  reproduce: 'Reproduce',
  repair: 'Repair',
  verify: 'Verify',
  protect: 'Protect',
}

/** Demo scenarios offered in the welcome-screen dropdown. */
export const scenarios: Record<Scenario, string> = {
  drifted: 'Drifted guide · 2 findings',
  clean: 'Clean guide · no drift',
  empty: 'No supported examples',
  error: 'Repository loading error',
}

/** Breakpoint where the inspector becomes a full-screen mobile panel. */
export const MOBILE_QUERY = '(max-width: 799px)'

/** Default file opened when a workspace loads. */
export const DEFAULT_FILE = 'docs/quickstart.md'

/** Contract file linked from the evidence inspector. */
export const CONTRACT_FILE = 'docs/openapi.json'

/** Validates a public GitHub repository URL (owner/repo only). */
export const GITHUB_REPO_PATTERN = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/

/** True when the viewport is at or below the mobile breakpoint. */
export const isMobile = () => window.matchMedia(MOBILE_QUERY).matches
