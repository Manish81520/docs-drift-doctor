from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from docs_drift_doctor.api import create_app
from docs_drift_doctor.detection import detect
from docs_drift_doctor.repair import propose
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2] / "fixtures/widgets"


def test_only_request_bytes_change() -> None:
    name = "broken/quickstart.md"
    raw = (ROOT / name).read_bytes().replace(b"\n", b"\r\n").rstrip(b"\r\n")
    row = detect({name: raw}, (ROOT / "openapi.json").read_bytes()).findings[0]
    proposal, candidate = propose(raw, row, "s", "scan", "fixture", None)
    assert candidate == raw.replace(b"GET /v1/widget/42", b"GET /v1/widgets/42", 1)
    assert proposal.diff.startswith("--- a/broken/")
    with pytest.raises(ValueError):
        propose(raw, row, "s", "scan", "human", "GET /\nextra")


def test_approval_boundary_and_wrong_targets() -> None:
    with TestClient(create_app(), base_url="http://127.0.0.1") as c:
        c.headers.update(
            {
                "Origin": "http://localhost:5173",
                "X-DDD-Session": c.get("/api/v1/bootstrap").json()["session_token"],
            }
        )
        ws = c.post("/api/v1/workspaces", json={"fixture_id": "broken"}).json()
        scan = c.post("/api/v1/scans", json={"snapshot_id": ws["snapshot_id"]}).json()
        fields = {
            "scan_id": scan["scan_id"],
            "example_id": scan["finding_ids"][0],
            "origin": "fixture",
        }
        url = "/api/v1/patches"
        assert c.post(url, json={**fields, "file": "openapi.json"}).status_code == 422
        assert (
            c.post(url, json={**fields, "example_id": scan["results"][2]["id"]}).status_code == 422
        )
        proposal = c.post(url, json=fields).json()
        approve = {
            "patch_id": proposal["patch_id"],
            "approve": True,
            "reviewed_diff_sha256": proposal["diff_sha256"],
        }
        verify = "/api/v1/verifications"
        assert (
            c.post(verify, json={**approve, "reviewed_diff_sha256": "changed"}).status_code == 409
        )
        assert c.post(verify, json={**approve, "approve": False}).status_code == 422
        with patch("docs_drift_doctor.execution.read_get", new_callable=AsyncMock) as net:
            net.return_value = (503, b"")
            unavailable = c.post(verify, json=approve).json()
            assert unavailable["status"] == "inconclusive"
            assert (
                c.post(
                    "/api/v1/workspace/advance",
                    json={"verification_id": unavailable["verification_id"]},
                ).status_code
                == 409
            )
            net.side_effect = [(200, (ROOT / "openapi.json").read_bytes()), (200, b'{"id":42}')]
            passed = c.post(verify, json=approve).json()
            assert passed["status"] == "passed"
        revised = c.post(
            url, json={**fields, "origin": "human", "replacement_line": "GET /wrong"}
        ).json()
        assert (
            c.post(
                "/api/v1/workspace/advance", json={"verification_id": passed["verification_id"]}
            ).status_code
            == 409
        )
        assert c.post(verify, json=approve).status_code == 409
        with patch("docs_drift_doctor.execution.read_get", new_callable=AsyncMock) as net:
            failure = c.post(
                verify,
                json={
                    **approve,
                    "patch_id": revised["patch_id"],
                    "reviewed_diff_sha256": revised["diff_sha256"],
                },
            ).json()
            assert failure["status"] == "failed"
            net.assert_not_awaited()
        c.post("/api/v1/workspaces", json={"fixture_id": "clean"})
        assert c.post(url, json=fields).status_code == 409
