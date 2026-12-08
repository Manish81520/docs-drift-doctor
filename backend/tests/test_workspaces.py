from docs_drift_doctor.api import create_app
from fastapi.testclient import TestClient


def test_pinned_scans_and_snapshot_replacement() -> None:
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        url = "/api/v1/workspaces"
        assert client.post(url, json={"fixture_id": "broken"}).status_code == 403
        client.headers.update(
            {
                "Origin": "http://127.0.0.1:5173",
                "X-DDD-Session": client.get("/api/v1/bootstrap").json()["session_token"],
            }
        )
        assert client.post(url, json={"fixture_id": "../"}).status_code == 422
        assert client.post(url, json={"fixture_id": "clean", "path": "/"}).status_code == 422
        broken = client.post(url, json={"fixture_id": "broken"}).json()
        file = "/api/v1/files/" + broken["files"][0]["file_id"]
        assert "GET /v1/widget/42" in client.get(file).json()["source"]
        scan = "/api/v1/scans"
        old = {"snapshot_id": broken["snapshot_id"]}
        result = client.post(scan, json=old).json()
        assert [r["evidence"]["status"] for r in result["results"]] == [
            "DD001",
            "DD002",
            "contract_match",
        ]
        clean = client.post(url, json={"fixture_id": "clean"}).json()
        assert client.post(scan, json=old).status_code == 409
        assert client.get(file).status_code == 404
        assert (
            client.post(scan, json={"snapshot_id": clean["snapshot_id"]}).json()["finding_ids"]
            == []
        )
