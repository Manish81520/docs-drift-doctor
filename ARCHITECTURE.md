# P0 architecture

## Decision and delivery boundary

**B05 implementation, 2026-12-08.** The real scan path uses same-origin session bootstrap, workspace creation, opaque file reads and snapshot scans. The app retains one active pinned workspace per process. Opening another invalidates prior file and snapshot IDs. The frontend provider passes detector IDs, inclusive spans, request text and contract evidence to the existing reader. The mock provider remains available separately. The following B02/U02 implementation note describes the earlier prototype.

**Implementation update, 2026-12-07:** a frontend-only prototype now sits above the unchanged health-only backend. `web/src/App.tsx` composes `components/`; `hooks/useWorkflow.ts` owns navigation and workflow state; `lib/` holds shared constants and report download. Authored data and the asynchronous adapter live separately in `prototype/fixtures.ts`, `provider.ts` and `types.ts`. `Document.tsx` uses react-markdown/remark-gfm with raw HTML disabled, external images omitted and relative links restricted to loaded files. Real integration will replace the provider boundary and add server-owned authority; client-side mock approvals/checks are not security controls or independent verification. The engine/contracts below remain future requirements. No router, database, motion library or backend business logic was added.

Selected during Design on 2026-12-03; the human subsequently approved Build entry for B02 boilerplate. Only the HTTP health adapter, frontend shell, local runner and foundational checks are implemented. The remaining P0 engine/contracts/security matrix below are implementation requirements, not claims of existing behavior. Product scope and acceptance targets remain in [PRODUCT.md](PRODUCT.md); sequencing and remaining gates are in [DEVELOPMENT.md](DEVELOPMENT.md).

Ship a **local, single-user application**: one Python package containing the engine, CLI and FastAPI HTTP adapter; one React interface; and a separately started, developer-owned FastAPI demo. Serve the built frontend from the application process. During development Vite proxies `/api` to that process. Application and demo bind to numeric loopback addresses. A runnable local release is the P0 delivery choice; public hosted execution is outside this security design.

| Decision | Selected approach and reason | Alternative deferred or rejected |
| --- | --- | --- |
| UI | React + TypeScript + Vite; ordinary CSS with [DESIGN.md](DESIGN.md) tokens; native controls and `fetch`. | SSR adds no value to the local workspace. Tailwind, a general component suite and a state/query library are unnecessary initially. |
| Engine | Python + FastAPI/Pydantic, Uvicorn, markdown-it-py for fence extraction, HTTPX for bounded requests; standard-library JSON, hashing, diff and CLI support. | A Node-only engine duplicates the demo's Python environment. AST inference, framework adapters and an agent runtime exceed P0. |
| Rendering | `react-markdown` + `remark-gfm`, safe custom components and source-position matching. Backend parsing decides findings; frontend parsing presents the original document. | A custom renderer is harder to maintain; Monaco and rich-text editing are unnecessary for a request-line repair. |
| State | One bounded in-memory workspace with immutable inputs/results; downloadable Markdown, diff and JSON evidence. Restart discards session state. | SQLite/SQLAlchemy, scan history, queues, event buses and object storage add maintenance without a P0 need. |
| Execution | Controlled demo and explicit fixture request allowlists; fixed assertions authored with the demo. | Arbitrary repository execution needs a different isolation model. Docker is not required for trusted developer code; this is not a general sandbox. |
| Quality/release | pytest, Vitest + React Testing Library, Playwright and GitHub Actions. Standard virtual environment/pip and npm with checked-in locks. | No custom test framework, cloud account, GitHub App or paid service. Exact compatible versions and lockfiles are established and checked in B02. |

The frontend library supports CommonMark, GFM via a plugin and component overrides; its documentation warns that plugins and unsafe URL transforms can weaken safety. Keep raw HTML disabled and apply the policies below. [react-markdown documentation](https://github.com/remarkjs/react-markdown)

## Modules and data flow

These are modules in one package, not services or an extensibility framework. Except for `backend/docs_drift_doctor/api.py` and the initial `web/src` shell, names below are future Build destinations. Root `scripts/run.py` only supervises local development/built-app processes; it is separate from the product CLI.

| Boundary | Responsibility | Must not do |
| --- | --- | --- |
| `inputs.py` | Load allowlisted demo files, capture bytes/hashes, parse the limited contract; CLI can read explicitly selected local docs/spec beneath its declared input root. | Follow symlinks, fetch refs, import repository code or accept browser filesystem paths. |
| `detect.py` | Extract supported examples with line spans; deterministic path/method matching and coverage accounting. | Execute requests, infer replacement intent or claim runtime truth. |
| `execute.py` | Resolve an example ID to a bounded request under trusted fixture policy; record actual response/assertions. | Accept client URLs, shell, arbitrary headers or executable snippets. |
| `repair.py` | Construct a candidate request-line replacement and unified diff; enforce the documentation-only boundary. | Change source/spec/policy, approve itself or mark a patch verified. |
| `verify.py` | Rebuild the reviewed candidate from pinned bytes; rerun boundary, detection, coverage and runtime checks. | Trust proposal explanations, cached execution or an AI verdict. |
| `models.py`, `api.py`, `cli.py` | Typed records; thin HTTP/CLI adapters over the same engine; bounded in-memory state in the API process. | Embed a second rules implementation. |
| `web/src` components | Shell, explorer, document, diagnostic anchor, evidence inspector and repair review; reducer for workspace/action state. | Decide execution permissions or verification outcomes. |
| `demo/`, `fixtures/`, `tests/` | Owned demo, pinned Markdown/OpenAPI, trusted request policy, labeled evaluation fixtures and tests. | Trust a downloaded repository's execution manifest. |

Flow: **pinned files → immutable snapshot → scan/examples/findings → controlled request → actual evidence → reviewed patch → freshly reconstructed candidate → independent verification → downloadable artifacts → CLI/CI rerun**. The UI selects IDs; the server resolves content and authority. Contract, runtime, approval, verification and CI are separate records, never one ambiguous green status.

## Inputs and deterministic detection

The P0 browser opens the bundled demo's `broken` or `clean` fixture by ID. It ingests actual Markdown/OpenAPI bytes, not embedded fake findings. File explorer and source views show those inputs. Uploads, remote URLs and GitHub intake are unnecessary for P0; I01 adds a read-only source adapter later. The CLI validates locally saved candidate Markdown against the pinned spec without GitHub access.

- Markdown: UTF-8 without BOM; preserve bytes and LF/CRLF endings for hashes/patches. Render prose, headings, lists, links, tables and fenced code. Detection supports **top-level fenced `http` blocks with exactly one nonempty request line**, `METHOD /path`, using a known uppercase HTTP method. No headers, bodies, queries, fragments, URLs, credentials or templating in examples. Nested/multiline/malformed `http` blocks are unsupported with reasons. Other fence languages are separately counted as outside extraction coverage, remain unverified and do not turn a JSON response illustration into a failed HTTP check. Prose is not claimed as API coverage; zero supported request examples is inconclusive.
- Paths: `/` or slash-separated nonempty ASCII segments using letters, digits, `_`, `-`, `.` and `~`; exclude `.`/`..` segments, repeated slash, backslash, `%`, control characters and whitespace. Permit a trailing slash and compare it exactly. Do not guess normalization.
- Contract: OpenAPI **3.1.0 JSON**, valid `paths` and object-valued operations for known methods. Read only the path/method subset, not full schema validation. Reject duplicate JSON keys and malformed path/operation definitions. Support literal paths and whole-segment `{name}` parameters. Ignore `servers` for execution. No `$ref` fetching: Path Item refs or unsupported path patterns make detection inconclusive for the scan rather than creating false missing-path findings. Schema refs are not evaluated and do not affect DD001/DD002.
- Match case-sensitively: exact concrete path first, otherwise one compatible template with equal segment count. Multiple matches are ambiguous/unverified. No matching path yields **DD001** only; a matched path without the documented method yields **DD002** only. A match yields `contract_match`, never runtime success. Do not infer DD003–DD005.
- Findings include file hash and request/fence line ranges, documented method/path, contract hash and evidence. DD002 includes the matched path's escaped JSON Pointer and allowed methods; DD001 references `/paths` with an absence explanation, not a nonexistent operation pointer. Stable IDs derive from snapshot, file, fence position and rule; sort by file, line and rule.

Concrete-before-template matching follows OpenAPI; refusing ambiguity and limiting the subset are project decisions. [OpenAPI 3.1.0 Paths Object](https://spec.openapis.org/oas/v3.1.0.html#paths-object)

markdown-it-py exposes token line maps. Convert zero-based, end-exclusive spans to **one-based inclusive lines** in the API; avoid byte/UTF-16 column arithmetic. Match rendered `pre` nodes by fence span and source text using `node.position`, not obsolete `sourcePos` props. On disagreement, show exact source lines and a mapping warning rather than attaching evidence to the wrong passage. Test both parsers on identical fixtures. [markdown-it-py API](https://markdown-it-py.readthedocs.io/en/latest/using.html), [react-markdown migration notes](https://github.com/remarkjs/react-markdown/blob/main/changelog.md)

## Records and status semantics

Use Pydantic records/JSON and `schema_version: 1` on reports. IDs are opaque strings; SHA-256 values are full lowercase hex; times are UTC ISO 8601; durations are milliseconds. Hash raw file bytes; contract comparison additionally uses canonical JSON (sorted keys, fixed separators, UTF-8). Results are immutable after completion; another action creates another record.

| Record | Required content |
| --- | --- |
| Snapshot / File | Snapshot/fixture IDs, input kind, actual Git SHA or null, file IDs, safe relative paths, raw hashes, source text, canonical contract hash, trusted policy version. Never invent a commit SHA. |
| Scan / Example | Snapshot and rules/engine versions; examples with file/fence/request spans, method/path, support status/reason and match result; checked/drifted/ambiguous/unsupported and outside-extraction fence counts; findings. |
| Finding | Rule, example ID, source span/hash, message, documented request, contract hash/JSON Pointer/evidence. Runtime references are separate and optional. |
| Execution | Document hash, example/policy IDs, actual method/URL, start/duration, status code or null, bounded response/content type, truncation flag; named assertions with expected/observed values; `passed`, `failed`, `blocked` or `error` and reason. |
| Patch | Snapshot/file/base hash, example ID, original/replacement line, candidate hash, origin `fixture` or `human` (future `ai`), unified diff and diff hash. Creation grants no approval. |
| Verification | Patch/diff/candidate/contract/policy hashes, review approval bound to them, fresh scan/execution references, named checks, `passed`, `failed` or `inconclusive`, limitations/timestamps. |
| Check report | Input hashes, scan, requested execution/verification results, coverage, engine version, exit classification and environment; actual CI run URL/SHA only when available. |

Blocked, error, ambiguous, unsupported and not-run examples remain **runtime unverified**. `failed` means an actual assertion failed after a response; a timeout is an error, not proof of drift. A verification pass is scoped to its patch/checks, not general documentation correctness or CI. The interface must preserve these distinctions.

## HTTP and CLI contracts

Routes below use `/api/v1`. JSON bodies reject unknown fields and are limited to 16 KiB; replacement lines are at most 2,048 ASCII characters and must parse as the supported request grammar. IDs belong to the current workspace. Return typed records with IDs and pinned input hashes, not HTML fragments. Operations are bounded and synchronous; no queue/websocket framework. Reject overlapping mutations with `409 busy` and disable duplicate actions while pending.

| Method and route | Request | Success/result |
| --- | --- | --- |
| `GET /health` (implemented B02) | None | `200`: service `docs-drift-doctor`, status `ready`, version, UTC `checked_at`, monotonic `uptime_seconds`, fresh `request_id`; `Cache-Control: no-store`. `503`/`starting` if lifespan startup has not run. Read-only availability, not demo or documentation verification. |
| `GET /bootstrap` | None | `200`: engine version, capabilities, limits, ephemeral session token, demo availability; no scan/execution. |
| `POST /workspaces` | `{fixture_id: "broken"\|"clean"}` | `201`: workspace/snapshot/file metadata. UI confirms replacing current work; old IDs become stale. |
| `GET /workspace` | None | `200`: snapshot and completed result records, allowing refresh to recover in-memory work; `404` if none. |
| `GET /files/{file_id}` | None | `200`: relative path, hash, exact decoded source; no arbitrary path argument. |
| `POST /scans` | `{snapshot_id}` | `201`: Scan/examples/findings/coverage. Unsupported cases are explicit. |
| `POST /executions` | `{scan_id, example_id}` | `201`: Execution including blocked/error outcomes; no URL/method override. |
| `POST /patches` | `{scan_id, example_id, origin, replacement_line?}` | `201`: Patch; `fixture` resolves an exact-input trusted recipe, `human` supplies a line. No filename/generalized patch input. |
| `POST /verifications` | `{patch_id, reviewed_diff_sha256, approve: true}` | `201`: Verification after checking hash and reconstructing candidate. Approval is local only. |
| `POST /workspace/advance` | `{verification_id}` | `201`: new immutable snapshot using the passed candidate bytes; preserves completed evidence, invalidates old active scan/approval and returns a fresh scan. No disk write. |
| `GET /patches/{id}/artifact?kind=diff\|markdown` | None | `200`: immutable attachment; no repository write. UI keeps verification status visible. |
| `POST /checks` | `{snapshot_id}` | Local Protect runs the CLI validation engine on the current in-memory snapshot with execution enabled. The downloadable report retains the check and its exit code. |
| `GET /report` | None | `200`: downloadable JSON containing current snapshot metadata and completed evidence, including limitations. |

Errors: `{error: {code, message, retryable, details}}`, with safe field-level details. Use `400` malformed payload, `403` origin/token violation, `404` missing ID, `409` stale/busy/hash mismatch, `413` size limit, `422` unsupported requested input/invalid replacement and `500` unexpected failure with safe reference ID. A blocked example normally produces an execution record. No secrets or stack traces in errors.

Implemented and exercised from the repository root with `PYTHONPATH=backend`: `python -m docs_drift_doctor check --root <input-root> --docs <relative.md> --openapi <relative.json> [--execute-demo] [--report <output.json>]`; repeat `--docs` for multiple files. Developer selects output path; documents cannot select it. Exit `0` only when requested checks pass, at least one supported request exists and no requested example is unresolved; `1` for supported drift/failed assertion; `2` for invalid input, unsupported `http` blocks, blocked required checks or infrastructure error. Exit `2` takes precedence over `1`; report both causes. Outside-extraction fences are reported as coverage limits, not failed requests. Omitting execution cannot produce runtime success.

## Controlled execution

Build fixture: `GET /v1/widgets/{widget_id}` with fixed data for ID 42. Broken docs contain `GET /v1/widget/42` (DD001; intended real 404) and `POST /v1/widgets/42` (DD002; blocked execution). Repair is `GET /v1/widgets/42`, expected 200 and JSON top-level `id` equal to integer 42. B06 observed both GET outcomes and confirmed zero outbound calls for the blocked POST. See [B06 evidence](evidence/SESSION_LOG.md#build-007--2026-12-08-asiakolkata). Fixed value assertions are fixture oracles, not DD004 schema validation.

Export/pin the demo's OpenAPI at Build time. Before each execution/verification operation, compare the running demo's canonical `/openapi.json` hash with the pinned fixture. If unreachable or different, retain static findings and mark runtime unverified. FastAPI exposes `.openapi()` and `/openapi.json`. [FastAPI documentation](https://fastapi.tiangolo.com/how-to/extending-openapi/)

Application-owned policy binds each logical fixture example to exact allowed before/after paths and fixed expectations. It is separate from imported files and cannot be patched. Allow the known broken GET even though missing from the contract so it can be reproduced. Block every other target, including arbitrary loopback paths. A corrected DD002 runs only after becoming the approved GET. Start only the owned demo using a fixed developer command; HTTP requests cannot spawn processes.

Use `http://127.0.0.1:8001` for the demo, application on port 8000 and Vite on 5173. Overrides are developer launch settings limited to numeric loopback/fixed port, never browser/document inputs. Construct requests from validated method/path. HTTPX: `trust_env=False`, `follow_redirects=False`, no proxy/retries/ambient credentials/shared cookies; fixed safe headers only. [Environment behavior](https://www.python-httpx.org/environment_variables/), [redirect behavior](https://www.python-httpx.org/quickstart/#redirection-and-history)

Limits: one active execution; connect/read/write/pool timeouts 1/2/2/1 seconds; outer **3-second total deadline per HTTP request** (preflight and example each bounded); total 10 seconds per UI verification and 30 seconds per CLI check. On deadline, remaining checks are unverified. Stream at most 64 KiB per example response, with the separate 1 MiB spec limit for preflight; request identity encoding, reject compressed responses and record truncation. Truncated/content-error responses cannot pass assertions. Phase timeouts do not replace an overall deadline. [HTTPX timeouts](https://www.python-httpx.org/advanced/timeouts/), [connection limits](https://www.python-httpx.org/advanced/resource-limits/)

## Repair and independent verification

Implemented in B07–B08 for the pinned Widget workspace. The server retains a single current proposal and passed candidate. Starting an edit revokes its approval before enabling input. Artifact downloads remain bound to immutable proposal IDs. Advances retain execution, review and verification records and rotate snapshot and file IDs. The report exports the current scan and the workspace history. State lasts until workspace replacement or process restart.

P0 edits one request line in one existing `.md` file per candidate. Preserve all other bytes/line endings; no additions, deletions, renames or arbitrary diff application. Deterministic proposals use only application-owned recipes keyed to original example/hash. Otherwise offer a labeled human replacement field; never infer intent from the nearest endpoint.

1. Server constructs candidate/diff from immutable base bytes. UI shows original/proposed request, complete diff and origin. Editing creates new hashes and clears approval.
2. “Approve and verify” sends the reviewed diff hash. Verifier checks snapshot/contract/policy versions and rejects stale IDs/hashes. No file or Git write occurs.
3. Reconstruct candidate independently of proposal claims; enforce the one-line/one-document boundary again. Reparse the complete candidate: affected fence stays supported, its finding clears, no new finding appears and supported-example count does not decrease. Other pre-existing findings remain visible and do not become verified.
4. Execute the corrected GET freshly against the matching demo using the original fixed assertion oracle. Wrong existing endpoints and changed expectations cannot manufacture a pass. Missing applicable execution yields `inconclusive`.
5. Emit named check results linked to candidate hash; retain original failure. “Use verified version” creates a derived in-memory snapshot and rescans, enabling successive repairs without overwriting prior fixes. Reject advance if its base is no longer current. Download Markdown/diff/report; human decides whether to apply and commit. CLI/CI validate saved bytes again.

Independent means a separate verifier path and fresh input/results, not a second model or duplicate detector. Reusing deterministic parsing is intentional; correlated defects remain a risk addressed by labeled/adversarial tests. A patch pass can coexist with other unresolved findings, but a whole-document clean check cannot. P1 AI uses the same boundary; GitHub approval/auth is a separate P1 design task.

## Security and verification matrix

The host/developer account and owned demo are trusted. No untrusted code runs; malicious local processes and public multiuser hosting are outside the threat model. Never expose this configuration as if it had tenant isolation/authentication.

| Boundary | Required control | Build verification |
| --- | --- | --- |
| Input/resources | Browser fixture IDs only; CLI files beneath explicit root, reject symlinks/traversal/nonregular files. Max 20 docs, 256 KiB each, 2 MiB combined Markdown, 1 MiB spec, JSON depth 64, Markdown nesting 20, 100 examples; 50 retained operations/workspace, then export/reset. | Path/encoding/duplicate-key/deep/large/limit tests; no outside-root reads. |
| Local API | Exact Host allowlist, same origin, no wildcard CORS; mutations require permitted Origin and ephemeral `X-DDD-Session` token from bootstrap. JSON only; token in memory, never URL/log. Reject null origins; dev proxy permits documented local UI origin. | Cross-origin forms, missing/wrong token, forged Host, stale workspace and duplicate operations rejected. Mitigates drive-by web requests, not hostile local users. |
| Markdown/evidence | No raw HTML/MDX/scripts/dynamic imports; escape response/diff text. Images become descriptive alt-text placeholders in P0, preventing remote tracking. Internal links resolve loaded file IDs; external HTTP(S) links require deliberate navigation and `noopener noreferrer`; block other schemes. Production CSP: assets/connect self, objects/frames none. | Malicious HTML/URL, external images, response-as-HTML, broken links and mapping tests; development allowances stay development-only. |
| Network/authority | Exact fixture policy, GET-only, fixed origin, no redirects/proxy/cookies, response/time bounds. Docs and instruction-like text remain data. | Non-GET, encoded/arbitrary path, redirect, proxy environment, timeout, compressed/large body and spec mismatch remain unverified; no non-demo contact. |
| Patch/evidence | Immutable base/expectations, review bound to diff, doc-only enforcement twice. Store only safe response header `content-type` and bounded text from known secret-free demo. | Forged diff, non-doc edit, removed fence, wrong endpoint, edited oracle, stale approval and cached-success substitution rejected. Revisit log policy before P1 secrets. |
| Automation | Owned code only; Actions read-only permissions, pinned action revisions, no secrets or `pull_request_target` execution of submitted code; human controls publishing. | Clean fixture with execution exits 0; DD001-only broken GET with execution exits 1; DD002 static check exits 1, its requested non-GET execution exits 2. CI may assert expected failures to keep its test job green, retaining raw exits/logs. |

Unit tests cover parsing/matching, spans, status semantics and patch boundaries. Integration tests exercise API/error contracts and real loopback demo. Component/browser tests cover document mapping, keyboard/reflow, reduced motion and welcome-to-report walkthrough. Freeze labeled evaluation before measuring [product targets](PRODUCT.md). Mocks cannot replace the real failing/passing GET or actual Actions run. CI uses the same engine/CLI and starts only the owned demo.

## Risks and fallbacks

Resolve parser/render mapping in B04/B05; source fallback preserves evidence but inline diagnostics must work before P0 acceptance. Keep extraction to the specified grammar if wider parsing grows. Require human repair when intent is unknown. Runtime failure preserves static results, but the demo must be fixed to complete P0. Export before reset/restart. Use a runnable local release if hosting is costly. No fallback may silently remove execution, verification, Markdown rendering or real CI.

P1/P2 choices for remote intake, schemas, AI, GitHub authorization, history and frameworks remain open until selected after P0. No empty extension framework is required now.
