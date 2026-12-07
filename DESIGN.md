# Dark-first product design

## Current prototype — superseding visual specification

The human requested a frontend evaluation before backend work, then explicitly requested a darker palette with gradients. This section supersedes the earlier palette, no-gradient/no-font-download rules and B02-only implementation status below; those are retained as historical design rationale, not current constraints. Functional P0 requirements remain unchanged.

The implemented identity is an editorial document workspace: charcoal/navy surfaces, Newsreader headings, system sans interface/prose and monospace code. Newsreader is self-hosted under `web/public/fonts/` with its OFL license, downloaded from the official Google Fonts repository. An original document/check mark accompanies the wordmark. No decorative imagery or animation library.

Current CSS tokens: canvas `#0D1018`, chrome `#111621`, document `#151B28`, raised `#202A3A`, divider `#303C51`, control `#7C8DA8`, text `#E9EDF5`, muted `#AAB7CC`, accent `#A2D6FA`, warning `#E9BF82`, error `#EFA89D`, success `#94D7C3`. Primary actions blend `#A6E0F4` → `#9FB9F5` with dark text; navy gradients appear on welcome/splash and workflow chrome. Reading/code surfaces stay solid. Earlier contrast figures below apply only to their historical palette, not this one; no current full accessibility conformance is claimed.

At ≥1200px the workspace uses a 218px explorer, flexible reader and 330px evidence inspector (240/360px rails at ≥1600px). At 800–1199px files move to a dialog; below 800px evidence replaces the document with a Back action. Toolbars wrap at narrow widths. Actual Markdown includes headings, tables, code, safe links and line-linked DD001/DD002 annotations. Rendered/source views, filters and file/finding selection are functional.

All repository contents, scan findings, execution, verification and CI outcomes are explicitly simulated. The connection form only labels a bundled fixture. The initial splash advances after a local module load without a forced branding delay; welcome can replay it. Four scenarios expose drift, clean contract data, zero supported examples and loading failure. Real health is isolated under Service status. A patch edit clears approval/results; two successful simulated repairs accumulate in memory. Refresh discards prototype state; JSON export is labeled SIMULATION ONLY. No real PR/CI/repository action is offered.

Skill order: `$design-taste-frontend` established composition/type/product-led copy → `$impeccable` written critique/craft floor guided states, focus and responsiveness → `$emil-design-eng` and `$animate` frequency/purpose guidance constrained motion to 120ms primary-button press feedback. Frequent navigation is immediate; reduced motion removes authored transitions/transforms. Gradients are static. Native dialogs handle modality/Escape and restore focus; stable Markdown component identities preserve annotation focus.

| Before | After | Why |
| --- | --- | --- |
| Async repair opening lost its trigger focus | Capture the trigger before loading; restore after closing | Keyboard continuity |
| Desktop selection hid the document after narrowing | Set focused evidence mode only at the mobile breakpoint | Predictable responsive navigation |
| Recreated Markdown render functions remounted annotations | Stable renderer components with document context | Preserve focused controls during state updates |

TasteSkill marketing effects, random palette dealing and bans on mock labels were overridden by the human's app/explicit-mock requirements. Impeccable's extra snapshot documents were not created. Two independent reviewers were authorized and attempted, but account usage limits prevented completed reports; no score, CLI clean verdict or overlay is claimed. Browser screenshots and tests are genuine; full screen-reader/zoom review remains open. See [session evidence](evidence/SESSION_LOG.md#build-002--2026-12-07-asiakolkata). Stop for visual approval.

## Historical Design-stage specification (superseded where noted above)

## Authority and direction

The human authorized Design on 2026-12-03 and explicitly replaced the earlier light-first direction, then approved Build entry for the foundation. **Dark mode is the default and the only mandatory visual preference.** Prior white/gray palettes, named-product styling references and dashboard compositions are historical inspiration only, not constraints. B02 implements only the identity/welcome foundation and genuine service status; the document workspace and full splash/bootstrap flow below remain future work. Product requirements remain in [PRODUCT.md](PRODUCT.md), technical behavior in [ARCHITECTURE.md](ARCHITECTURE.md), delivery tasks in [DEVELOPMENT.md](DEVELOPMENT.md).

The direction is **a document with an evidence margin**. The maintainer reads a real API guide and checks a suspect passage without losing it. A deep blue-green frame surrounds a slightly warmer reading surface; pale blue marks selection/action, and muted amber, coral and green carry explicit evidence states. The distinguishing detail is the same compact line marker repeated at the affected passage and at the inspector's source citation. It connects a claim to its evidence without connector lines, decorative graphs or an IDE costume.

The workspace combines Read (document) and Operate (review controls). Assume a developer working at a laptop, switching between code and documentation; dark presentation is the human's preference, not a claim of universal ergonomic superiority. Use ordinary navigation and controls. Identity comes from measured type, coherent surfaces, marginal annotations and precise wording. No decorative photos, gradients, glow, glass, fake terminals, KPI cards or AI chat surface. These are design choices for P0, not inherited blanket bans on future work.

| Alternative considered | Decision |
| --- | --- |
| Full editor/IDE with toolbars and resizable panels | Familiar but encourages source editing and adds state/drag work; use fixed responsive regions and a small repair field. |
| Issue dashboard followed by a separate detail page | Easy to build but hides the document and separates the claim from evidence; retain findings within the reader. |
| Wizard with one screen per lifecycle verb | Useful for first-run explanation, but forces repeated context switching; use a short welcome and progressive inspector sections. |
| Bright accent, black surfaces and theatrical motion | Competes with semantic status and reading; choose tinted dark layers, softer ink and motion only for occasional spatial changes. |

## Visual system

These selected design values are authoritative; B02 CSS implements the subset used by its shell. Use opaque colors for critical text/states; opacity must not silently reduce contrast.

| Token | Value | Role |
| --- | --- | --- |
| `canvas` | `#101719` | Outer frame and code background |
| `chrome` | `#131D20` | Masthead and repository rail |
| `document` | `#192326` | Continuous reading surface |
| `elevated` | `#223035` | Inspector, input and occasional overlay |
| `divider` | `#38484D` | Nonessential separators; never the only control outline |
| `control-border` | `#7C9299` | Required field/control boundary |
| `text` | `#E8E6DD` | Warm primary text |
| `muted` | `#AFBCBD` | Secondary labels, timestamps, source positions |
| `accent` | `#A4C5E8` | Primary action fill, links, focus ring and selection marker |
| `selected` | `#2A4054` | Selected file/passage background |
| `warning` | `#E5BC78` | Contract mismatch; icon + words |
| `error` | `#F09A91` | Observed assertion failure or operation error, always separately labeled |
| `success` | `#91C9A7` | Specific passed checks; never a global trust seal |

Primary buttons use `accent` fill and `canvas` text. Status badges use semantic text and an icon on `document`/`elevated`, without transparent tints. Unverified uses `muted` plus an open-circle icon and the word “Unverified”; selection blue does not imply success. Inactive controls keep legible text, a disabled attribute and a nearby reason. Focus uses a 2px `accent` outline with 2px `canvas` separation so it is visible even on a filled button.

Calculated sRGB contrast on 2026-12-03: primary text/document **12.82:1**; muted/elevated **6.97:1**; muted/selected **5.49:1**; accent/selected **5.99:1**; semantic colors/selected **4.97–6.02:1**; control border/selected **3.28:1**; primary button label/fill **10.12:1**. These are token-pair calculations, not browser measurements or accessibility conformance. Aim for WCAG 2.2 AA: normal text ≥4.5:1 and meaningful controls/graphics ≥3:1; decorative dividers need not meet the control threshold. [WCAG 2.2](https://www.w3.org/TR/2023/REC-WCAG22-20231005/)

Typography: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` for interface and prose; `ui-monospace, "SFMono-Regular", Consolas, monospace` for code, methods, paths and hashes. No font downloads; measure fallback widths in Build. Use rem units: 12px metadata only, 14px controls, 16px/1.65 document body, 20px section headings, 28px document title, 32px welcome title at a 16px root. Headings weight 600, body 400, controls 500; avoid uppercase tracked micro-labels. Keep prose near 65–72 characters and code at 14px/1.55. Paths wrap at separators in metadata; source code retains whitespace with local horizontal scrolling.

Spacing scale: 4, 8, 12, 16, 24, 32, 48px. Controls 36px high on fine-pointer desktop, 44px on touch/narrow screens; at least 24px hit areas everywhere and 44px for primary/touch actions. A 4px radius for controls/code, 8px for dialogs only; no pill collection. Use 1px dividers, no panel shadows; overlays alone may use a subtle shadow. Icons are simple consistent line glyphs, 16px at controls/20px touch, accompanied by names. Brand is a text wordmark plus a small original pair of offset document strokes aligning at one end; it carries no status and needs no animation or external asset.

## Screens and responsive composition

**Splash:** render identity, “Check the example. Keep the evidence.” and the actual initialization phase: connecting to local service, reading capabilities, ready or failed. An indeterminate indicator is allowed only while work is pending. No fake percentage, minimum display time or forced intro. A fast response advances immediately. Failed boot shows “Local service unavailable”, retry and the setup instructions appropriate to the built release. The splash never triggers a scan or runtime example.

**Welcome:** a compact left-aligned product introduction with “Open controlled demo” as the primary action, an input summary (bundled Markdown and pinned OpenAPI), and a short explanation of what can run. Default to the intentionally drifted fixture; “Open clean fixture” is secondary. Opening loads the files and scans supported examples; requests execute only when explicitly triggered. P0 has no GitHub connect, recent-repository list, branch selector or fake account controls. Public intake belongs to P1, history to P2. After opening, select the main Markdown document, without automatically selecting or running a finding.

**Workspace first viewport:** a 52px masthead with wordmark, workspace name, “Controlled demo” label and restart/export actions. Below it, the left region lists repository files; the central region shows document title, a compact checked/unsupported summary and real rendered content; the right region provides contextual evidence. At 1440px use 208px explorer, flexible center (~872px) and 360px inspector, separated by rules. The center has 32px horizontal padding and a 32px diagnostic margin. Keep actual document content, not a metric panel, at the visual center. Inspector starts with guidance when nothing is selected. Top chrome can grow for zoom/wrapped labels; 52px is a default, not a clipping constraint.

| Available viewport width | Composition and behavior |
| --- | --- |
| ≥1280px | Three visible regions. Center fills remaining width; reading measure stays capped; each long region can scroll with a named landmark. No drag resizing. |
| 960–1279px | Explorer collapses behind “Files”; document + 336px inspector remain. File picker is a labeled dialog with focus return. |
| <960px | Single document region; “Files” opens a dialog. Evidence replaces the reading view with an explicit “Back to document” action restoring the selected passage/scroll. No squeezed three-pane view. |
| 320–599px | 16px document padding, markers become labeled buttons below their code block; toolbar wraps. Unified diff and stacked before/after. Code/tables may scroll within their own containers; page content must reflow. |

Use CSS grid/minmax and rem-based spacing; honor browser zoom rather than shrinking type to preserve columns. At desktop, programmatic navigation scrolls only the document region; on small screens it restores page position. At short heights and zoom, avoid sticky footers covering actions; evidence actions sit in normal flow. Verify at 1440, 1024, 768, 390 and 320px, 200% text size and 400% zoom. [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow)

## Core components and review path

| Component | Content and behavior |
| --- | --- |
| Repository explorer | Nested native lists/disclosure buttons, not a custom ARIA tree. File filter scoped to loaded files; selected file has text, blue marker and `aria-current`. Markdown opens rendered; OpenAPI opens escaped source. Counts include only actual scan findings. |
| Document reader | Semantic headings/prose/lists/tables/links, fenced code and inline diagnostic anchors from source positions. Preview/source controls are labeled buttons with pressed state. No line-number gutter on ordinary prose. Remote images use explanatory alt-text placeholders under the security policy. |
| Request block | Monospace request with method/path emphasis, copy action and source line citation. Keep the entire actual source visible; no fabricated response below it. Only supported `http` requests need lightweight method/path coloring; no general syntax-highlighter dependency. |
| Diagnostic anchor | 32px margin button with warning icon, rule and accessible description, e.g. “DD001, line 12: path absent from contract”. Selection highlights that block and repeats its line marker in the inspector. Multiple findings stay individually reachable; do not use color-only dots or hover-only explanations. |
| Findings controls | Compact rule/status filter and previous/next finding controls above the document, with “n of m” derived from real data. Selecting reveals its passage and inspector. A filter never hides unrelated document text. |
| Evidence inspector | Header: rule, explanation and file/line. Then “Documented”, “Contract” (hash, matched path or absence), “Runtime” (not run / actual request, response, assertions), “Repair” and “Verification”. Progressive disclosure for raw JSON/hash details, not hidden core evidence. One contextual primary action at a time. |
| Repair review | Labeled origin, editable replacement request line when needed, original/proposed line and unified diff. Offer rendered before/after of the affected document region; switch views without losing the proposed line. Side-by-side text only if available width ≥1000px; otherwise stacked. Use `−`/`+` and “Removed”/“Added” labels, not red/green alone. |
| Verification result | Named checks and fresh runtime evidence linked to candidate/contract hashes. Primary action “Use verified version” updates only the in-memory document and rescans; secondary download actions export Markdown/diff/evidence. Unresolved findings remain visible. No auto-commit, filesystem overwrite or PR button in P0. |
| Protect guidance | Show the built local validation command and actual CI evidence link when available; otherwise “CI not recorded”. Verification success does not light up a fictitious completed CI step. No GitHub credentials required to use local P0. |

The main path is open demo → read/find → select diagnostic → “Run controlled GET” → inspect actual failure → “Review correction” → inspect diff/origin → “Approve and verify” → inspect independent checks → use/export verified candidate → run local/CI validation. DD002's non-GET example remains blocked before repair. Any scope of approval is visible next to the action: “Verifies this document change locally. Does not write files or create a pull request.” Every replacement edit invalidates approval/results for that candidate. Full API/state semantics belong to [ARCHITECTURE.md](ARCHITECTURE.md).

## States, accessibility and interaction

| State | Presentation and next action |
| --- | --- |
| Loading files/scan | Preserve shell dimensions and name the active operation; static placeholders only while content is absent. Retain prior content during a rescan with a visible stale/pending label. No animated shimmer or invented completion percentage. |
| No selection | Inspector says “Select a marked passage to inspect its evidence.” Keep the document fully usable. |
| Clean supported scan | “No DD001/DD002 mismatches in n checked examples”; list unsupported coverage separately. Never “All documentation is correct.” |
| No supported examples / unsupported contract | Explain accepted syntax/version and unverified coverage; do not show a clean success state. Source stays available. |
| No filter matches | State the active filter and offer “Clear filter”; do not imply the repository has no files/findings. |
| Runtime not run / blocked | Neutral “Unverified” with reason. For non-GET or disallowed target, explain the bound; never offer a bypass. |
| Runtime unavailable / timeout / truncated | Preserve static findings and show a specific error, retry only when meaningful; incomplete response cannot appear passed. |
| Runtime assertion failed | Show observed status/value against expectation, including the actual bounded response and timestamp. Red applies to that failed check. |
| No deterministic correction | Explain uncertainty and offer human-authored replacement; no fabricated suggestion. |
| Patch stale / approval changed | Keep draft text, clear old approval, explain changed hash/input and require review of the new diff. |
| Verification failed / inconclusive | Show each failed/not-run check; keep original and candidate accessible; return to edit or retry, with no success badge. |
| Verification passed | “This change passed the listed checks”; retain before/after evidence and other findings. Offer use/export, not an automatic transition. |
| Reset / memory limit / restart | Warn that the workspace is temporary; offer report download before explicit reset. An app restart returns to welcome; a browser refresh recovers the current server workspace. |

Use landmarks, a skip-to-document link, sequential headings, table headers, visible labels, semantic buttons and sensible DOM order (files, document, evidence). Selecting a marker updates the inspector and announces its title politely; on desktop keep focus on the trigger and provide “Go to evidence”. Explicit navigation to evidence moves focus to its heading; Back restores the invoking marker. File dialogs use native `<dialog>` with accessible name, Escape close and focus return. No keyboard traps or hover-dependent actions. Do not auto-focus results when a background operation finishes; announce one concise status with `aria-live`, never the whole response body.

Native controls come first. The file hierarchy uses ordinary tab/disclosure behavior instead of inventing arrow-key tree semantics. Long errors wrap and include recovery actions; labels remain available at zoom. Copy success is a polite text confirmation; persistent operation results remain in the inspector rather than expiring toasts. External links visibly indicate leaving the app. Non-color status words/icons and diff signs remain meaningful in forced-colors mode. Test with keyboard, a screen reader and forced colors; automated checks alone cannot establish usability.

Emil-guided motion policy: frequent file/finding/preview changes and all keyboard-triggered navigation are immediate. Hover changes border/background only on fine pointers; no lifting rows or zooming text. A pointer-opened file dialog may use 160ms opacity plus ≤4px translation with `cubic-bezier(0.23, 1, 0.32, 1)`; exit 100ms. Interruptible CSS transitions only, no motion dependency, spring, staged entrance or animated diff. `prefers-reduced-motion: reduce` removes all authored movement and uses immediate state changes. Focus and result text never wait for animation. Do not promise cancellation for a bounded server request: the user can navigate away, but the result remains associated with its original IDs and cannot overwrite a newer selection.

## Skill contributions, critique and conflicts

This session **read and applied** the installed instructions of `design-taste-frontend`, `impeccable` and `emil-design-eng` to the specification. That is actual instruction-based skill use, not a claim that a CLI audit, image generation or browser review ran. Installation/discovery evidence remains in [SESSION_LOG.md](evidence/SESSION_LOG.md); all three appear in this session's supplied skill catalog. `animate` and `review-animations` were not invoked.

Execution order for this Design pass was TasteSkill composition → Impeccable specification critique/accessibility → Emil interaction refinement. Human approval follows this complete specification. After Build approval, implement it, then repeat Impeccable against the actual UI, Emil against actual interaction/motion, and verify. Suggested invocation names: `$design-taste-frontend` with a scoped composition task; `$impeccable critique` / `$impeccable audit` for rendered review; `$emil-design-eng` for interaction polish. `$animate` is optional for new purposeful motion; `$review-animations` requires explicit invocation (`disable-model-invocation: true`). Do not infer that its uninstalled `pick-ui-library` sibling is available.

| Skill contribution | Result in this specification | Limit/conflict resolved |
| --- | --- | --- |
| [TasteSkill](https://www.tasteskill.dev/docs): actual product material, alignment, consistent controls, concrete copy | Document-led first viewport, shared margin marker, one spacing/type system and verb/object actions | Marketing full-screen sections, randomized palette deals, mandatory effects/photos/hero animation and build gates do not apply to this authorized specification-only task. No kit copied or scripts run. |
| [Impeccable](https://impeccable.style/): Operate/Read, structural responsiveness, state completeness, critique | Source/contract/runtime separated; mobile evidence view; explicit unverified/partial success; measured text and control contrast | Existing launcher has no local engine and would bootstrap a download. Context CLI was not run; project context and applicable written references were read directly. No scored audit, hook, seed roll, generated comp or finish verdict claimed. Extra briefs/sidecars and mid-task direction interviews would conflict with the user's consolidated-doc and independent-design instructions. |
| [Emil's skills](https://github.com/emilkowalski/skills): frequency/purpose, focus, interruptibility and reduced motion | Instant repeated actions, stable focus/scroll, bounded optional dialog transition and no motion library | Decorative staggering, scale/blur experiments and automatic hero motion were rejected for a reading/review task; no animation code was reviewed or executed. |

Impeccable-guided critique changed the proposed design in four concrete ways: replaced a global “verified” badge with per-check states; moved narrow-screen evidence to a focused view instead of compressing three panes; retained unsupported counts beside clean results; and raised control-border luminance after its first contrast calculation fell below 3:1 on selected surfaces. Emil refinement removed animated finding selection, kept focus on the invoking marker and made late responses selection-safe. These are specification reviews, not observations of a running interface.

User requirements, security, accessibility and functional truth outrank skill defaults. The human explicitly delegated visual choices; no further palette interview is needed. Build entry is now approved, but further business implementation waits for the B02 handoff. The full workspace still requires parser mapping, focus, mobile, zoom and screen-reader verification during Build/Test.

### B02 applied subset

TasteSkill's composition guidance informed the aligned reading surface, adjacent service panel and original document-stroke mark. Impeccable's written Operate/Read and craft-floor guidance informed semantic landmarks, honest states, wrapping and controls; Emil's frequency/purpose guidance kept checks immediate, with no authored animation or motion dependency. This was instruction-based use in that order, not a Taste gate or scored Impeccable engine audit; project constraints continue to override marketing assets, decorative motion, random palette selection and extra sidecar documents. Third-party skills were not changed.

The real shell has been inspected in-browser and through captured 1440/390px renders. Browser tests cover keyboard entry, reduced-motion mode and no page overflow at five widths; component tests exercise loading, unavailable, malformed/error, recovery, timeout and periodic checks. B12's complete product/accessibility review remains open, including screen-reader and zoom testing. Commands, genuine screenshots and limits are recorded once in [BUILD-001](evidence/SESSION_LOG.md#build-001--2026-12-03-asiakolkata).
