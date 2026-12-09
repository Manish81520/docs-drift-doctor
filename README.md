# Docs Drift Doctor

**Your code evolves. Your documentation should too.**

Technical documentation can fall behind changing API endpoints, parameters, schemas and examples, causing trouble during integration and onboarding. Docs Drift Doctor is a proposed evidence-backed tool to compare documentation with source code and API contracts, reproduce supported examples, suggest documentation corrections and independently verify them before human-approved GitHub pull requests.

The intended workflow is **Detect → Reproduce → Repair → Verify → Protect**. The actual document is the primary workspace; findings should explain their evidence and link to the affected text. See [PRODUCT.md](PRODUCT.md) for scope and [DESIGN.md](DESIGN.md) for the interface vision.

## Current status

Open **Open broken Widget fixture** or **Open clean Widget fixture**, then **Scan fixture**. The local backend reads pinned Markdown and OpenAPI bytes, runs the B04 detector and returns static contract evidence. Select an inline annotation or a Diagnostics entry to inspect its source and contract location. The source view preserves request line numbers. With the separate Widgets service running, use **Reproduce** in the Inspector for live request evidence. Choose **Review correction** to inspect the proposal origin and complete diff. **Edit replacement** revokes the current review and lets you generate a human-authored diff. Review the exact change, then choose **Approve and verify**. A passing result enables **Use verified version**, which advances the in-memory workspace and refreshes its findings. Repeat for the remaining finding. Download the candidate or diff from the review dialog, or use **Export evidence** in the Inspector. Opening a different fixture or restarting the service clears the workspace history. Select **Protect → Run local validation** to check the current snapshot again, including fresh bounded GETs. Export the JSON evidence. GitHub Actions runs separately on push.

**Open demo workspace** still opens the separate mock workflow for simulated reproduction, repair, verification and CI. Service status checks backend availability. See [DEVELOPMENT.md](DEVELOPMENT.md) for the current gate.

## Install and run

Run commands from the repository root. Tested on macOS ARM64 with Python **3.14.6**, Node **26.5.1**, npm **12.2.3** and Make; runtime versions are recorded in `.python-version` and `.node-version`. Install those prerequisites separately. The runner uses POSIX process groups (macOS/Linux); Linux and other runtime versions have not been verified, and native Windows is not supported yet.

```sh
make install
make dev
```

`make install` creates `.venv`, installs hash-locked Python dependencies and runs `npm ci` against `web/package-lock.json`. No credentials or API keys are needed. To select an explicit Python executable, use `make install PYTHON=/absolute/path/to/python3.14`.

Open [the app](http://127.0.0.1:5173/). The frontend proxies `/api` to [the backend health endpoint](http://127.0.0.1:8000/api/v1/health). “Backend connected” requires a successful response matching the health contract; check time, uptime and response ID come from the backend. Checks repeat every 15 seconds and time out after 5 seconds. “Check again”/“Retry connection” performs a fresh request.

**Shutdown:** press **Ctrl+C in the terminal running `make dev`**. The runner stops both service process groups it launched; a service failure also shuts down its sibling. It never stops an unrelated port owner. Stop this dev server before browser tests: Vite permits only one dev instance per project.

### Reproduce the Widgets example locally

From the root with the existing virtual environment, run:

```sh
.venv/bin/python -m pytest -q backend/tests/test_widgets_demo.py
```

FastAPI TestClient calls the standalone demo in process. The stale `GET /v1/widget/42` returns 404. The corrected `GET /v1/widgets/42` returns 200 with `{"id":42,"name":"Desk lamp","in_stock":true}`. The smoke suite also compares the served `GET /openapi.json` with the [pinned OpenAPI 3.1.0 contract](fixtures/widgets/openapi.json).

The [broken guide](fixtures/widgets/broken/quickstart.md) contains a stale path, a POST method mismatch, and a valid GET control. The [clean guide](fixtures/widgets/clean/quickstart.md) corrects both mismatches. The [unsupported example](fixtures/widgets/unsupported/quickstart.md) includes a query string. [Manually authored expectations](backend/tests/widgets_expected.csv) identify each request by file and one-based line. The POST and query example remain unexecuted. For live reproduction, launch the isolated app with `.venv/bin/python -m uvicorn demo.widgets:app --app-dir backend --host 127.0.0.1 --port 8001` when that port is free. Ctrl+C stops it. If port 8001 is occupied, select a free port for the demo and export the same numeric `DDD_DEMO_PORT` in the application terminal before starting Docs Drift Doctor. A missing or mismatched demo produces a preflight error.

### Configuration and troubleshooting

Defaults work without `.env`. To customize, create or edit a root `.env` using the plain `KEY=value` entries in the table below; preserve any existing values. The human removed `.env.example` during restructuring. Shell variables override `.env`; unknown keys, invalid ports and equal frontend/backend ports are rejected. No `VITE_*` secret variables or dotenv dependency are used.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DDD_BACKEND_PORT` | `8000` | Loopback API and built-app port |
| `DDD_FRONTEND_PORT` | `5173` | Loopback Vite port |
| `DDD_LOG_LEVEL` | `info` | Uvicorn: critical/error/warning/info/debug |

If a port is occupied, stop its known owner or select a different port (1024–65535); do not kill processes indiscriminately. If disconnected, inspect the startup terminal and retry. HTTP errors or malformed health payloads show “Connection error”, never success. A permission-denied bind inside a restricted tool sandbox requires permission to run local servers; it is not proof another process owns the port. Both services bind only to `127.0.0.1`; do not expose this single-user build publicly.

## Runnable release and validation

From a clean checkout, run `make install && make build`. Start the owned Widgets service using the command above in one terminal and run `make serve` in another. Open the URL printed by the runner. Choose the broken fixture, scan, reproduce and review each finding, approve and verify, then use each verified version. Finish with Protect. Stop both processes with Ctrl+C in their respective terminals. The broken and clean guides on disk remain reproducible inputs.

To validate from the repository root using the same check as Protect:

```sh
PYTHONPATH=backend .venv/bin/python -m docs_drift_doctor check \
  --root fixtures/widgets --docs clean/quickstart.md --openapi openapi.json --execute-demo
```

Omit `--execute-demo` for static checks. Repeat `--docs` for multiple guides. Add `--report path.json` to create a new report file. Exit **0** means the requested checks passed, **1** indicates drift or a failed assertion, and **2** indicates incomplete checks, blocked execution or invalid inputs. A static clean check supplies no execution evidence. Runtime mode requires the pinned Widgets contract and only permits the exact fixture requests.

[The check workflow](.github/workflows/validate.yml) exercises clean and drifted cases. For reviewer evidence, see the [milestone and submission status](DEVELOPMENT.md), [session records](evidence/SESSION_LOG.md) and [model usage](evidence/MODEL_USAGE.csv). To include the real fixture walkthroughs in the browser suite against an already running app and demo, use `DDD_LIVE_WIDGETS=1 DDD_E2E_BASE_URL=http://127.0.0.1:8000 npm --prefix web run test:e2e` (substitute the printed app URL).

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

Open [the built app](http://127.0.0.1:8000/). FastAPI serves both generated assets and API; no Vite server is involved. Ctrl+C stops it. If port 8001 is occupied, select a free port for the demo and export the same numeric `DDD_DEMO_PORT` in the application terminal before starting Docs Drift Doctor. A missing or mismatched demo produces a preflight error. This release targets one developer on numeric loopback.
