from datetime import datetime
from pathlib import Path
from uuid import UUID

from docs_drift_doctor.api import create_app
from fastapi.testclient import TestClient


def test_health_is_live_and_not_cached() -> None:
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        first = client.get("/api/v1/health")
        second = client.get("/api/v1/health")
    assert first.status_code == 200
    assert first.headers["cache-control"] == "no-store"
    data = first.json()
    assert data["status"] == "ready"
    assert data["service"] == "docs-drift-doctor"
    assert data["uptime_seconds"] >= 0
    assert datetime.fromisoformat(data["checked_at"]).tzinfo is not None
    UUID(data["request_id"])
    assert data["request_id"] != second.json()["request_id"]
    assert data["checked_at"] != second.json()["checked_at"]


def test_health_requires_application_startup() -> None:
    client = TestClient(create_app(), base_url="http://127.0.0.1")
    response = client.get("/api/v1/health")
    assert response.status_code == 503
    assert response.json()["status"] == "starting"


def test_host_boundary_and_unknown_routes() -> None:
    with TestClient(create_app(), base_url="http://127.0.0.1") as client:
        assert client.get("/api/v1/health", headers={"Host": "evil.example"}).status_code == 400
        assert client.post("/api/v1/health").status_code == 405
        assert client.get("/api/v1/scans").status_code == 404
        response = client.get("/api/v1/health", headers={"Origin": "https://evil.example"})
        assert "access-control-allow-origin" not in response.headers


def test_built_frontend_and_api_share_origin(tmp_path: Path) -> None:
    (tmp_path / "index.html").write_text("<h1>Test shell</h1>")
    with TestClient(create_app(tmp_path), base_url="http://127.0.0.1") as client:
        assert "Test shell" in client.get("/").text
        assert client.get("/api/v1/health").status_code == 200
        assert client.get("/api/v1/missing").status_code == 404
        assert client.get("/../pyproject.toml").status_code == 404
