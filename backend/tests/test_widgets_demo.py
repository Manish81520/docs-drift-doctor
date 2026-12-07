import csv
import json
from pathlib import Path

from demo.widgets import app
from fastapi.testclient import TestClient

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures" / "widgets"


def test_stale_and_corrected_get() -> None:
    with TestClient(app) as client:
        stale = client.get("/v1/widget/42")
        corrected = client.get("/v1/widgets/42")

    assert stale.status_code == 404
    assert corrected.status_code == 200
    # Type-sensitive comparison: Python dict equality treats True and 1 as equal.
    expected = {"id": 42, "name": "Desk lamp", "in_stock": True}
    assert json.dumps(corrected.json(), sort_keys=True) == json.dumps(expected, sort_keys=True)


def test_served_contract_matches_pin() -> None:
    pinned = json.loads((FIXTURES / "openapi.json").read_text())
    with TestClient(app) as client:
        response = client.get("/openapi.json")

    assert response.status_code == 200
    assert response.json() == pinned
    assert pinned["openapi"] == "3.1.0"
    assert set(pinned["paths"]) == {"/v1/widgets/{widget_id}"}
    assert set(pinned["paths"]["/v1/widgets/{widget_id}"]) == {"get"}


def test_authored_labels_reference_exact_request_lines() -> None:
    with Path(__file__).with_name("widgets_expected.csv").open(newline="") as labels:
        expected = list(csv.DictReader(labels))

    # Check the hand-labeled locations only. No request is derived from fixture text.
    locations = set()
    for row in expected:
        line = int(row["line"])
        lines = (FIXTURES / row["file"]).read_text().splitlines()
        assert 2 <= line < len(lines)
        assert lines[line - 2 : line + 1] == ["```http", row["request"], "```"]
        locations.add((row["file"], line))

    assert len(locations) == len(expected)
    assert len(locations) == sum(
        path.read_text().splitlines().count("```http") for path in FIXTURES.rglob("*.md")
    )
