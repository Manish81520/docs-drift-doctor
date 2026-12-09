"""Reproduce only developer-owned fixture examples against the fixed Widgets service."""

import asyncio
import json
import os
from dataclasses import dataclass, field
from datetime import UTC, datetime
from time import monotonic
from uuid import uuid4

import httpx

from docs_drift_doctor.detection import ExampleResult, parse_contract

DEMO_PORT = int(os.environ.get("DDD_DEMO_PORT", "8001"))
if not 1024 <= DEMO_PORT <= 65535:
    raise ValueError("DDD_DEMO_PORT must be between 1024 and 65535")
ORIGIN = f"http://127.0.0.1:{DEMO_PORT}"
VALID = "/v1/widgets/42"
POLICY = {
    ("broken/quickstart.md", 6): "/v1/widget/42",
    ("broken/quickstart.md", 18): VALID,
    ("clean/quickstart.md", 6): VALID,
    ("clean/quickstart.md", 12): VALID,
    ("clean/quickstart.md", 18): VALID,
}


@dataclass
class Evidence:
    example_id: str
    document_hash: str
    contract_hash: str
    documented_request: str
    execution_id: str = field(default_factory=lambda: uuid4().hex)
    started_at: str = field(default_factory=lambda: datetime.now(UTC).isoformat())
    policy_id: str = "widgets-v1"
    method: str | None = None
    path: str | None = None
    status: str = "error"
    reason: str = ""
    phase: str = "policy"
    status_code: int | None = None
    content_type: str = ""
    body: str = ""
    truncated: bool = False
    assertions: list[dict[str, object]] = field(default_factory=list)
    duration_ms: int = 0


async def read_get(path: str, limit: int, evidence: Evidence | None = None) -> tuple[int, bytes]:
    async with (
        asyncio.timeout(3),
        httpx.AsyncClient(
            trust_env=False,
            follow_redirects=False,
            timeout=httpx.Timeout(connect=1, read=2, write=2, pool=1),
            headers={"Accept-Encoding": "identity"},
        ) as client,
        client.stream("GET", ORIGIN + path) as response,
    ):
        if evidence:
            evidence.status_code = response.status_code
            evidence.content_type = response.headers.get("content-type", "")
        if response.headers.get("content-encoding", "identity").lower() != "identity":
            raise ValueError("Encoded response rejected")
        body = bytearray()
        async for chunk in response.aiter_raw():
            space = limit - len(body)
            body.extend(chunk[:space])
            if len(chunk) > space:
                if evidence:
                    evidence.truncated = True
                    evidence.body = body.decode(errors="replace")
                raise ValueError("Response exceeds byte limit")
        return response.status_code, bytes(body)


async def reproduce(row: ExampleResult) -> Evidence:
    ex = row.example
    record = Evidence(row.id, row.file_hash, row.contract_hash, ex.text)
    start = monotonic()
    try:
        allowed = POLICY.get((row.file, ex.request[0])) if ex.request else None
        if (
            row.file == "broken/quickstart.md"
            and ex.request
            and ex.request[0] in {6, 12}
            and row.evidence.status == "contract_match"
            and ex.path == VALID
        ):
            allowed = VALID
        if (
            row.evidence.status not in {"DD001", "contract_match"}
            or ex.problem
            or not allowed
            or ex.method != "GET"
            or ex.path != allowed
        ):
            record.status = "blocked"
            record.reason = "Only an exact approved fixture GET may run. No request sent."
            return record
        record.phase = "preflight"
        status, spec = await read_get("/openapi.json", 1024 * 1024)
        if status != 200 or parse_contract(spec).canonical_hash != row.contract_hash:
            raise ValueError("Live OpenAPI unavailable or differs from pinned contract")
        record.phase = "request"
        record.method, record.path = "GET", allowed
        status, body = await read_get(allowed, 65536, record)
        record.body = body.decode("utf-8")
        record.assertions.append(
            {"name": "HTTP status", "expected": 200, "observed": status, "passed": status == 200}
        )
        if status != 200:
            record.status, record.reason = "failed", f"HTTP {status}; expected 200"
            return record
        record.phase = "assertion"
        try:
            payload = json.loads(body)
        except (ValueError, RecursionError):
            payload = None
        observed = payload.get("id") if isinstance(payload, dict) else None
        passed = type(observed) is int and observed == 42
        record.assertions.append(
            {
                "name": "Integer widget id",
                "expected": 42,
                "observed": repr(observed)[:128],
                "passed": passed,
            }
        )
        record.status = "passed" if passed else "failed"
        record.reason = "Widget assertions passed" if passed else "Expected integer id 42"
    except (ValueError, RecursionError, httpx.HTTPError, TimeoutError) as error:
        record.reason = f"{record.phase}: {type(error).__name__}: {error}"
    finally:
        record.duration_ms = round((monotonic() - start) * 1000)
    return record
