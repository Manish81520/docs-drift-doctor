"""Single-process, developer-owned fixture snapshots."""

import asyncio
import os
import secrets
from dataclasses import asdict
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict

from docs_drift_doctor.detection import Scan, detect, digest
from docs_drift_doctor.execution import reproduce
from docs_drift_doctor.repair import Patch, check_candidate, propose
from docs_drift_doctor.validation import validate

ROOT = Path(__file__).resolve().parents[2] / "fixtures/widgets"


class OpenFixture(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fixture_id: Literal["broken", "clean"]


class ScanFixture(BaseModel):
    model_config = ConfigDict(extra="forbid")
    snapshot_id: str


class ExecuteFixture(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scan_id: str
    example_id: str


class Proposal(ExecuteFixture):
    origin: Literal["fixture", "human"]
    replacement_line: str | None = None


class Approval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    patch_id: str
    reviewed_diff_sha256: str
    approve: Literal[True]


class Advance(BaseModel):
    model_config = ConfigDict(extra="forbid")
    verification_id: str


def workspace_routes() -> APIRouter:
    router = APIRouter(prefix="/api/v1")
    snapshot = ""
    files: dict[str, tuple[str, bytes]] = {}

    active: Scan | None = None
    scan_id = ""
    running = False

    patch: Patch | None = None
    verified: tuple[str, bytes] | None = None
    history: list[dict[str, object]] = []
    artifacts: dict[str, tuple[Patch, bytes]] = {}

    token = secrets.token_urlsafe(32)
    ports = (os.getenv("DDD_FRONTEND_PORT", "5173"), os.getenv("DDD_BACKEND_PORT", "8000"))
    origins = {f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in ports}

    @router.get("/bootstrap")
    async def bootstrap(response: Response) -> dict[str, str]:
        response.headers["Cache-Control"] = "no-store"
        return {"session_token": token}

    async def authorize(request: Request) -> None:
        if (
            request.headers.get("origin") not in origins
            or request.headers.get("x-ddd-session") != token
        ):
            raise HTTPException(403, "Local session required")
        if request.url.path != "/api/v1/workspaces" and len(history) >= 50:
            raise HTTPException(409, "Workspace evidence limit reached. Export and reopen.")
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            raise HTTPException(415, "JSON required")

    @router.post("/workspaces", status_code=201, dependencies=[Depends(authorize)])
    async def open_workspace(body: OpenFixture) -> dict[str, object]:
        nonlocal snapshot, files, active
        if running:
            raise HTTPException(409, "Execution in progress")
        guide = f"{body.fixture_id}/quickstart.md"
        loaded = {}
        for name in (guide, "openapi.json"):
            path = ROOT / name
            if path.resolve() != path or not path.is_file():
                raise HTTPException(503, "Pinned fixture unavailable")
            loaded[uuid4().hex] = (name, path.read_bytes())
        history.clear()
        artifacts.clear()
        active = None
        files = loaded
        snapshot = uuid4().hex
        return {
            "workspace_id": uuid4().hex,
            "snapshot_id": snapshot,
            "files": [
                {"file_id": key, "path": name, "hash": digest(raw)}
                for key, (name, raw) in files.items()
            ],
        }

    @router.get("/files/{file_id}")
    async def get_file(file_id: str) -> dict[str, str]:
        if file_id not in files:
            raise HTTPException(404, "Unknown or stale file")
        name, raw = files[file_id]
        return {"path": name, "hash": digest(raw), "source": raw.decode()}

    @router.post("/scans", status_code=201, dependencies=[Depends(authorize)])
    async def scan(body: ScanFixture) -> dict[str, object]:
        nonlocal active, scan_id
        if running:
            raise HTTPException(409, "Execution in progress")
        if not snapshot or body.snapshot_id != snapshot:
            raise HTTPException(409, "Snapshot expired. Reopen the fixture.")
        docs = dict(files.values())
        contract = docs.pop("openapi.json")
        result = detect(docs, contract)
        active = result
        scan_id = uuid4().hex
        return {
            "snapshot_id": snapshot,
            "scan_id": scan_id,
            **asdict(result),
            "finding_ids": [item.id for item in result.findings],
        }

    @router.post("/executions", status_code=201, dependencies=[Depends(authorize)])
    async def execute(body: ExecuteFixture) -> dict[str, object]:
        nonlocal running
        if running:
            raise HTTPException(409, "Execution in progress")
        if active is None or scan_id != body.scan_id:
            raise HTTPException(409, "Scan expired. Rescan the fixture.")
        row = next((item for item in active.results if item.id == body.example_id), None)
        if row is None:
            raise HTTPException(404, "Unknown example")
        running = True
        try:
            evidence = await reproduce(row)
            record = {"scan_id": scan_id, "snapshot_id": snapshot, **asdict(evidence)}
            history.append(record)
            return record
        finally:
            running = False

    def current_patch() -> Patch:
        if (
            running
            or not patch
            or patch.snapshot_id != snapshot
            or patch.scan_id != scan_id
            or not active
        ):
            raise HTTPException(409, "Stale proposal or operation in progress")
        return patch

    @router.post("/patches", status_code=201, dependencies=[Depends(authorize)])
    async def create_patch(body: Proposal) -> Patch:
        nonlocal patch, verified
        if running or not active or scan_id != body.scan_id:
            raise HTTPException(409, "Scan is stale or busy")
        row = next((r for r in active.findings if r.id == body.example_id), None)
        if not row:
            raise HTTPException(422, "Expected a current Markdown drift finding")
        raw = dict(files.values())[row.file]
        try:
            new, candidate = propose(
                raw, row, snapshot, scan_id, body.origin, body.replacement_line
            )
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        patch, verified = new, None
        artifacts[new.patch_id] = (new, candidate)
        history.append(asdict(new))
        return new

    @router.delete("/patches/{patch_id}", dependencies=[Depends(authorize)])
    async def revoke(patch_id: str) -> dict[str, bool]:
        nonlocal patch, verified
        if current_patch().patch_id != patch_id:
            raise HTTPException(409, "Stale proposal")
        patch, verified = None, None
        return {"revoked": True}

    @router.post("/verifications", status_code=201, dependencies=[Depends(authorize)])
    async def verify(body: Approval) -> dict[str, object]:
        nonlocal running, verified
        p = current_patch()
        if p.patch_id != body.patch_id or p.diff_sha256 != body.reviewed_diff_sha256:
            raise HTTPException(409, "Reviewed proposal changed")
        assert active
        row = next(r for r in active.findings if r.id == p.example_id)
        docs = dict(files.values())
        contract = docs.pop("openapi.json")
        verified = None
        running = True
        vid = uuid4().hex
        record: dict[str, object] = {
            "verification_id": vid,
            "patch_id": p.patch_id,
            "snapshot_id": snapshot,
            "scan_id": scan_id,
            "example_id": row.id,
            "reviewed_diff_sha256": p.diff_sha256,
            "candidate_hash": p.candidate_hash,
            "contract_hash": p.contract_hash,
        }
        try:
            candidate, target = check_candidate(docs, contract, active, row, p)
            async with asyncio.timeout(10):
                runtime = await reproduce(target)
            record["runtime"] = asdict(runtime)
            record["static_check"] = "Target cleared; other examples and coverage preserved"
            record["reason"] = runtime.reason
            if runtime.status == "passed":
                verified = (vid, candidate)
                record["status"] = "passed"
            else:
                record["status"] = "failed" if runtime.status == "failed" else "inconclusive"
        except ValueError as error:
            record.update(status="failed", reason=str(error))
        except TimeoutError:
            record.update(status="inconclusive", reason="Verification deadline exceeded")
        finally:
            running = False
        history.append(record)
        return record

    @router.post("/workspace/advance", status_code=201, dependencies=[Depends(authorize)])
    async def advance(body: Advance) -> dict[str, object]:
        nonlocal snapshot, files, verified
        p = current_patch()
        if not verified or verified[0] != body.verification_id:
            raise HTTPException(409, "Current candidate has no matching passed verification")
        candidate = verified[1]
        docs = dict(files.values())
        if digest(docs[p.file]) != p.base_hash or digest(candidate) != p.candidate_hash:
            raise HTTPException(409, "Candidate or base changed")
        docs[p.file] = candidate
        files = {uuid4().hex: (name, raw) for name, raw in docs.items()}
        snapshot = uuid4().hex
        verified = None
        result = await scan(ScanFixture(snapshot_id=snapshot))
        history.append(
            {
                "advanced_from": p.snapshot_id,
                "snapshot_id": snapshot,
                "verification_id": body.verification_id,
            }
        )
        return {
            "snapshot_id": snapshot,
            "scan": result,
            "path": p.file,
            "source": candidate.decode(),
        }

    @router.get("/patches/{patch_id}/artifact")
    async def artifact(patch_id: str, kind: Literal["diff", "markdown"]) -> Response:
        if patch_id not in artifacts:
            raise HTTPException(404, "Unknown artifact")
        saved, raw = artifacts[patch_id]
        extension = "diff" if kind == "diff" else "md"
        return Response(
            saved.diff.encode() if kind == "diff" else raw,
            media_type="text/plain",
            headers={"Content-Disposition": f'attachment; filename="candidate.{extension}"'},
        )

    @router.post("/checks", status_code=201, dependencies=[Depends(authorize)])
    async def protect(body: ScanFixture) -> dict[str, object]:
        nonlocal running
        if running or active is None or body.snapshot_id != snapshot:
            raise HTTPException(409, "Scan is stale or busy")
        docs = dict(files.values())
        contract = docs.pop("openapi.json")
        running = True
        try:
            result = await validate(docs, contract, execute=True)
            record = {"snapshot_id": snapshot, "check_id": uuid4().hex, **result}
            history.append(record)
            return record
        finally:
            running = False

    @router.get("/report")
    async def report() -> dict[str, object]:
        return {
            "snapshot_id": snapshot,
            "scan_id": scan_id,
            "current_scan": asdict(active) if active else None,
            "records": history,
            "scope": "Local fixture checks; no CI or repository write",
        }

    return router
