"""Single-process, developer-owned fixture snapshots."""

import os
import secrets
from dataclasses import asdict
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict

from docs_drift_doctor.detection import detect, digest

ROOT = Path(__file__).resolve().parents[2] / "fixtures/widgets"


class OpenFixture(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fixture_id: Literal["broken", "clean"]


class ScanFixture(BaseModel):
    model_config = ConfigDict(extra="forbid")
    snapshot_id: str


def workspace_routes() -> APIRouter:
    router = APIRouter(prefix="/api/v1")
    snapshot = ""
    files: dict[str, tuple[str, bytes]] = {}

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
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            raise HTTPException(415, "JSON required")
        if len(await request.body()) > 16384:
            raise HTTPException(413, "Request too large")

    @router.post("/workspaces", status_code=201, dependencies=[Depends(authorize)])
    async def open_workspace(body: OpenFixture) -> dict[str, object]:
        nonlocal snapshot, files
        guide = f"{body.fixture_id}/quickstart.md"
        loaded = {}
        for name in (guide, "openapi.json"):
            path = ROOT / name
            if path.resolve() != path or not path.is_file():
                raise HTTPException(503, "Pinned fixture unavailable")
            loaded[uuid4().hex] = (name, path.read_bytes())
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
        if not snapshot or body.snapshot_id != snapshot:
            raise HTTPException(409, "Snapshot expired. Reopen the fixture.")
        docs = dict(files.values())
        contract = docs.pop("openapi.json")
        result = detect(docs, contract)
        return {
            "snapshot_id": snapshot,
            "scan_id": uuid4().hex,
            **asdict(result),
            "finding_ids": [item.id for item in result.findings],
        }

    return router
