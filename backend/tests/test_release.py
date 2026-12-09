import csv
from pathlib import Path

import pytest
from docs_drift_doctor.__main__ import read_input
from docs_drift_doctor.detection import detect

DATA = Path(__file__).parent / "evaluation"


def test_frozen_labels() -> None:
    with (DATA / "labels.csv").open() as source:
        expected = {int(r["line"]): r["status"] for r in csv.DictReader(source)}
    scan = detect(
        {"examples.md": (DATA / "examples.md").read_bytes()}, (DATA / "contract.json").read_bytes()
    )
    observed = {r.example.request[0]: r.evidence.status for r in scan.results if r.example.request}
    assert observed == expected


def test_local_input_boundaries(tmp_path: Path) -> None:
    file = tmp_path / "guide.md"
    file.write_bytes(b"123")
    (tmp_path / "linked").symlink_to(file)
    for name in ["linked", "../guide.md", str(file), ".", "guide.md"]:
        with pytest.raises((ValueError, OSError)):
            read_input(tmp_path, name, 2)


def test_parser_limits() -> None:
    with pytest.raises(ValueError, match="100 HTTP"):
        detect({"many.md": b"```http\nGET /\n```\n" * 101}, (DATA / "contract.json").read_bytes())
    with pytest.raises(ValueError, match="64 levels"):
        detect({}, b'{"openapi":"3.1.0","paths":{},"x-data":' + b"[" * 64 + b"0" + b"]" * 64 + b"}")


def test_body_capped_before_json_parsing() -> None:
    from docs_drift_doctor.api import create_app
    from fastapi.testclient import TestClient

    with TestClient(create_app(), base_url="http://localhost") as client:
        assert (
            client.post(
                "/api/v1/workspaces",
                content=b"x" * 16385,
                headers={"Content-Type": "application/json"},
            ).status_code
            == 413
        )
