import asyncio
from dataclasses import replace
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from docs_drift_doctor import execution
from docs_drift_doctor.api import create_app
from docs_drift_doctor.detection import detect
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2] / "fixtures/widgets"
PIN = (ROOT / "openapi.json").read_bytes()
ROWS = detect({"broken/quickstart.md": (ROOT / "broken/quickstart.md").read_bytes()}, PIN).results


@pytest.mark.parametrize("kind", ["post", "unsafe", "destination", "ambiguous", "unsupported"])
def test_policy_blocks_before_preflight(kind: str) -> None:
    row = ROWS[1] if kind == "post" else ROWS[0]
    if kind in {"unsafe", "destination"}:
        row = replace(
            row,
            example=replace(
                row.example, path="//example.invalid" if kind == "destination" else "/unapproved"
            ),
        )
    elif kind == "ambiguous":
        row = replace(row, evidence=replace(row.evidence, status="inconclusive"))
    elif kind == "unsupported":
        row = replace(row, example=replace(row.example, problem="Unsupported"))
    with patch.object(execution, "read_get", new_callable=AsyncMock) as network:
        result = asyncio.run(execution.reproduce(row))
        assert result.status == "blocked" and result.method is None
        network.assert_not_awaited()


@pytest.mark.parametrize(
    ("responses", "status", "phase"),
    [
        ([(200, b"{}")], "error", "preflight"),
        ([(302, b"")], "error", "preflight"),
        ([httpx.ReadTimeout("deadline")], "error", "preflight"),
        ([(200, PIN), TimeoutError()], "error", "request"),
        ([(200, PIN), (302, b"")], "failed", "request"),
        ([(200, PIN), (200, b'{"id":42.0}')], "failed", "assertion"),
        ([(200, PIN), (200, b'{"id":42}')], "passed", "assertion"),
    ],
)
def test_outcomes(responses: list[object], status: str, phase: str) -> None:
    with patch.object(execution, "read_get", side_effect=responses) as network:
        result = asyncio.run(execution.reproduce(ROWS[2]))
        assert (result.status, result.phase) == (status, phase)
        assert network.await_count == len(responses)


class Data(httpx.AsyncByteStream):
    async def __aiter__(self):  # type: ignore[no-untyped-def]
        yield b"a" * 65537


@pytest.mark.parametrize("encoding", ["identity", "gzip"])
def test_stream_restrictions(encoding: str) -> None:
    requests = []

    def handler(req: httpx.Request) -> httpx.Response:
        requests.append(req)
        return httpx.Response(200, headers={"Content-Encoding": encoding}, stream=Data())

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    record = execution.Evidence("id", "doc", "pin", "GET /")
    with patch.object(httpx, "AsyncClient", return_value=client) as factory:
        with pytest.raises(ValueError):
            asyncio.run(execution.read_get(execution.VALID, 65536, record))
        kwargs = factory.call_args.kwargs
        assert kwargs["trust_env"] is False and kwargs["follow_redirects"] is False
        assert kwargs["headers"]["Accept-Encoding"] == "identity"
    assert record.truncated == (encoding == "identity")
    assert len(record.body) == (65536 if encoding == "identity" else 0)
    assert len(requests) == 1 and str(requests[0].url) == execution.ORIGIN + execution.VALID


def test_execution_ids_and_request_boundary() -> None:
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        route = "/api/v1/executions"
        ids = {"scan_id": "old", "example_id": "unknown"}
        assert client.post(route, json=ids).status_code == 403
        client.headers.update(
            {
                "origin": "http://localhost:5173",
                "x-ddd-session": client.get("/api/v1/bootstrap").json()["session_token"],
            }
        )
        assert client.post(route, json=ids).status_code == 409
        ws = client.post("/api/v1/workspaces", json={"fixture_id": "broken"}).json()
        body = {"snapshot_id": ws["snapshot_id"]}
        scan = client.post("/api/v1/scans", json=body).json()
        ids["scan_id"] = scan["scan_id"]
        assert client.post(route, json=ids).status_code == 404
        ids["example_id"] = scan["results"][1]["id"]
        assert client.post(route, json={**ids, "path": "/"}).status_code == 422
        with patch.object(execution, "read_get", new_callable=AsyncMock) as network:
            assert client.post(route, json=ids).json()["status"] == "blocked"
            network.assert_not_awaited()
        client.post("/api/v1/scans", json=body)
        assert client.post(route, json=ids).status_code == 409


def test_total_deadline_interrupts_slow_stream() -> None:
    class SlowData(httpx.AsyncByteStream):
        async def __aiter__(self):  # type: ignore[no-untyped-def]
            for _ in range(8):
                await asyncio.sleep(0.5)
                yield b"x"

    internal = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda _: httpx.Response(200, stream=SlowData()))
    )
    with patch.object(httpx, "AsyncClient", return_value=internal), pytest.raises(TimeoutError):
        asyncio.run(execution.read_get(execution.VALID, 65536))


def test_overlapping_execution_and_workspace_mutations_are_rejected() -> None:
    async def exercise() -> None:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=create_app()), base_url="http://127.0.0.1"
        ) as client:
            token = (await client.get("/api/v1/bootstrap")).json()["session_token"]
            client.headers.update({"origin": "http://localhost:5173", "x-ddd-session": token})
            fixture = {"fixture_id": "broken"}
            workspace = (await client.post("/api/v1/workspaces", json=fixture)).json()
            snapshot = {"snapshot_id": workspace["snapshot_id"]}
            scan = (await client.post("/api/v1/scans", json=snapshot)).json()
            ids = {"scan_id": scan["scan_id"], "example_id": scan["results"][0]["id"]}
            entered, release = asyncio.Event(), asyncio.Event()

            async def wait(*args: object) -> tuple[int, bytes]:
                entered.set()
                await release.wait()
                return 503, b""

            with patch.object(execution, "read_get", side_effect=wait):
                first = asyncio.create_task(client.post("/api/v1/executions", json=ids))
                await asyncio.wait_for(entered.wait(), 1)
                try:
                    for route, body in [
                        ("executions", ids),
                        ("scans", snapshot),
                        ("workspaces", fixture),
                    ]:
                        assert (await client.post("/api/v1/" + route, json=body)).status_code == 409
                finally:
                    release.set()
                    await first
                assert (await client.post("/api/v1/scans", json=snapshot)).status_code == 201

    asyncio.run(exercise())
