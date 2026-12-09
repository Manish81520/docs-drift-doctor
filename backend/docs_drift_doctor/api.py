"""Local HTTP entry point. No repository processing or execution yet."""

import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import FastAPI, Response
from pydantic import BaseModel
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.staticfiles import StaticFiles
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from docs_drift_doctor import __version__
from docs_drift_doctor.workspaces import workspace_routes


class RequestBodyLimit:
    """Bound JSON bytes before FastAPI decodes a mutation, including chunked requests."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] not in {"POST", "DELETE"}:
            await self.app(scope, receive, send)
            return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > 16384:
                await Response("Request too large", status_code=413)(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        async def bounded() -> Message:
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, bounded, send)


class Health(BaseModel):
    service: Literal["docs-drift-doctor"] = "docs-drift-doctor"
    status: Literal["ready", "starting"]
    version: str
    checked_at: datetime
    uptime_seconds: float
    request_id: str


def create_app(static_dir: Path | None = None) -> FastAPI:
    started: float | None = None

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        nonlocal started
        started = time.monotonic()
        try:
            yield
        finally:
            started = None

    app = FastAPI(title="Docs Drift Doctor", version=__version__, lifespan=lifespan)
    app.add_middleware(RequestBodyLimit)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.get("/api/v1/health", response_model=Health)
    async def health(response: Response) -> Health:
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.status_code = 200 if started is not None else 503
        return Health(
            status="ready" if started is not None else "starting",
            version=__version__,
            checked_at=datetime.now(UTC),
            uptime_seconds=round(time.monotonic() - started, 3) if started is not None else 0,
            request_id=str(uuid4()),
        )

    app.include_router(workspace_routes())

    # Register API routes first; static mounting never changes unknown APIs into success.
    if static_dir is not None and (static_dir / "index.html").is_file():
        app.mount("/", StaticFiles(directory=static_dir, html=True), name="frontend")
    return app


app = create_app(Path(__file__).resolve().parents[2] / "web/dist")
