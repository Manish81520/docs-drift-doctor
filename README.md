# Docs Drift Doctor

**Your code evolves. Your documentation should too.**

Technical documentation can fall behind changing API endpoints, parameters, schemas and examples, causing trouble during integration and onboarding. Docs Drift Doctor is a proposed evidence-backed tool to compare documentation with source code and API contracts, reproduce supported examples, suggest documentation corrections and independently verify them before human-approved GitHub pull requests.

The intended workflow is **Detect → Reproduce → Repair → Verify → Protect**. The actual document is the primary workspace; findings should explain their evidence and link to the affected text. See [PRODUCT.md](PRODUCT.md) for scope and [DESIGN.md](DESIGN.md) for the interface vision.

## Current status

The interactive frontend prototype is now available through the commands below. Open the drifted demo, scan, select DD001/DD002, reproduce, review/approve a repair, simulate verification and preview CI protection. Clean, empty and loading-error scenarios are also available. **Every documentation workflow result is mock data; only Service status performs real backend requests.** Repository URLs are labels only, repairs remain in memory and refresh discards them. Backend business implementation awaits visual approval.

The B02 foundation runs: React/TypeScript/Vite frontend, FastAPI backend, real health connectivity and a dark responsive shell. **No documentation scanning, demo execution, repair or verification business features exist yet.** Health means service availability, not documentation correctness. See [DEVELOPMENT.md](DEVELOPMENT.md) for the next task and gate, [ARCHITECTURE.md](ARCHITECTURE.md) for contracts, and [session evidence](evidence/SESSION_LOG.md#build-001--2026-12-03-asiakolkata) for actual checks.

## Install and run

Run commands from the repository root. Tested on macOS ARM64 with Python **3.14.6**, Node **26.5.1**, npm **12.2.3** and Make; runtime versions are recorded in `.python-version` and `.node-version`. Install those prerequisites separately. The runner uses POSIX process groups (macOS/Linux); Linux and other runtime versions have not been verified, and native Windows is not supported yet.

```sh
make install
make dev
```

`make install` creates `.venv`, installs hash-locked Python dependencies and runs `npm ci` against `web/package-lock.json`. No credentials or API keys are needed. To select an explicit Python executable, use `make install PYTHON=/absolute/path/to/python3.14`.

Open [the app](http://127.0.0.1:5173/). The frontend proxies `/api` to [the backend health endpoint](http://127.0.0.1:8000/api/v1/health). “Backend connected” requires a successful response matching the health contract; check time, uptime and response ID come from the backend. Checks repeat every 15 seconds and time out after 5 seconds. “Check again”/“Retry connection” performs a fresh request.

**Shutdown:** press **Ctrl+C in the terminal running `make dev`**. The runner stops both service process groups it launched; a service failure also shuts down its sibling. It never stops an unrelated port owner. Stop this dev server before browser tests: Vite permits only one dev instance per project.

### Configuration and troubleshooting

Defaults work without `.env`. To customize, create or edit a root `.env` using the plain `KEY=value` entries in the table below; preserve any existing values. The human removed `.env.example` during restructuring. Shell variables override `.env`; unknown keys, invalid ports and equal frontend/backend ports are rejected. No `VITE_*` secret variables or dotenv dependency are used.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DDD_BACKEND_PORT` | `8000` | Loopback API and built-app port |
| `DDD_FRONTEND_PORT` | `5173` | Loopback Vite port |
| `DDD_LOG_LEVEL` | `info` | Uvicorn: critical/error/warning/info/debug |

If a port is occupied, stop its known owner or select a different port (1024–65535); do not kill processes indiscriminately. If disconnected, inspect the startup terminal and retry. HTTP errors or malformed health payloads show “Connection error”, never success. A permission-denied bind inside a restricted tool sandbox requires permission to run local servers; it is not proof another process owns the port. Both services bind only to `127.0.0.1`; do not expose this single-user build publicly.

## Verification

Install the pinned Playwright Chromium browser once, then run all checks. Browser installation needs network access and writes to Playwright's user cache; Linux may need additional OS browser libraries.

```sh
cd web
npx --no-install playwright install chromium
cd ..
make check
```

`make check` runs these targets sequentially; each can also run independently:

| Command | Check |
| --- | --- |
| `make lint` | Ruff lint/format and ESLint |
| `make typecheck` | Strict mypy and TypeScript |
| `make test` | Backend/runner pytest and React component Vitest tests |
| `make build` | Python byte-compilation and production Vite bundle |
| `make test-e2e` | Chromium with real temporary services on ports 18731/18732; stops them afterward |

Browser tests check live health refresh, simulated network/HTTP failure and recovery, keyboard entry, reduced-motion mode and overflow at 1440/1024/768/390/320px. They retain failure traces and desktop/mobile screenshots under ignored `web/test-results/`. They do not establish full accessibility conformance or business-workflow correctness.

They also exercise the complete mock repair journey, failed verification, approval invalidation, cumulative repairs, CI preview, filters, dialogs and scenario recovery. To test an already-running development app without starting a second Vite instance: `DDD_E2E_BASE_URL=http://127.0.0.1:5173 npm --prefix web run test:e2e`. Normal `make check` still starts its own temporary services, so stop `make dev` first.

Check HTTP directly while `make dev` is running:

```sh
curl --fail http://127.0.0.1:8000/api/v1/health
curl --fail http://127.0.0.1:5173/api/v1/health
```

Known nonblocking toolchain warnings: Starlette's TestClient deprecates its HTTPX adapter; npm 12 blocks the optional `fsevents` install script (tested Vite operation still works). No scripts were broadly enabled to suppress that warning. Lockfiles keep the tested versions reproducible; review upgrades separately. Python lock regeneration: edit `requirements.in`, run `make lock`, reinstall and rerun checks. Do not regenerate locks during ordinary setup.

## Run the built frontend

Stop `make dev`, then:

```sh
make build
make serve
```

Open [the built app](http://127.0.0.1:8000/). FastAPI serves both generated assets and API; no Vite server is involved. Ctrl+C stops it. This is a local runnable foundation, not a hardened public deployment or completed P0 release.
