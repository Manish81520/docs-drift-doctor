import csv
import hashlib
import json
from pathlib import Path

import pytest
from docs_drift_doctor.detection import detect

ROOT = Path(__file__).resolve().parents[2] / "fixtures/widgets"


def spec(paths: object) -> bytes:
    return json.dumps({"openapi": "3.1.0", "paths": paths}).encode()


def block(line: str) -> bytes:
    return f"```http\n{line}\n```\n".encode()


def test_all_hand_authored_locations_and_statuses() -> None:
    docs = {p.relative_to(ROOT).as_posix(): p.read_bytes() for p in ROOT.rglob("*.md")}
    contract = (ROOT / "openapi.json").read_bytes()
    result = detect(docs, contract)
    with Path(__file__).with_name("widgets_expected.csv").open(newline="") as labels:
        expected = [
            (r["file"], int(r["line"]), r["request"], r["expected_status"])
            for r in csv.DictReader(labels)
        ]
    assert [r.evidence.status for r in result.findings] == ["DD001", "DD002"]
    assert len(expected) == 7
    assert [
        (
            r.file,
            r.example.request[0] if r.example.request else None,
            r.example.text,
            r.evidence.status,
        )
        for r in result.results
    ] == expected
    assert detect(dict(reversed(docs.items())), contract) == result
    assert len({r.id for r in result.results}) == 7
    assert result.results[0].evidence.pointer == "/paths"
    method = result.results[1].evidence
    assert method.pointer == "/paths/~1v1~1widgets~1{widget_id}"
    assert method.allowed_methods == ("GET",)


def test_spans_and_hashes_use_original_bytes() -> None:
    raw = b"title\r\n\r\n~~~http\r\n\r\nGET /\r\n\r\n~~~"
    contract = spec({"/": {"get": {}}})
    scan = detect({"guide": raw}, contract)
    (finding,) = scan.results
    assert finding.example.fence == (3, 7)
    assert finding.example.request == (5, 5)
    assert finding.file_hash == hashlib.sha256(raw).hexdigest()
    assert scan.contract_raw_hash == hashlib.sha256(contract).hexdigest()
    other = detect({"guide": raw.replace(b"\r\n", b"\n")}, contract + b"\n")
    assert other.contract_hash == scan.contract_hash
    assert other.results[0].id != finding.id
    assert other.results[0].example == finding.example


@pytest.mark.parametrize(
    ("request_line", "status"),
    [
        ("GET /a/42", "DD002"),
        ("POST /a/42", "contract_match"),
        ("GET /a/4", "contract_match"),
        ("GET /A/4", "DD001"),
        ("GET /a/4/", "DD001"),
        ("GET /a/", "DD001"),
        ("GET /a/4/5", "DD001"),
        ("GET /", "contract_match"),
        ("GET /a/a-._~", "contract_match"),
    ],
)
def test_path_boundaries_and_exact_precedence(request_line: str, status: str) -> None:
    contract = spec({"/a/{id}": {"get": {}}, "/a/42": {"post": {}}, "/": {"get": {}}})
    match = detect({"f": block(request_line)}, contract).results[0].evidence
    assert match.status == status


@pytest.mark.parametrize(
    "line",
    [
        "GET /a//",
        "GET /a/../b",
        "GET /./",
        "GET /a%20b",
        "GET /a#frag",
        "GET /a?x",
        "GET /a/{id}",
        "GET https://example.invalid/a",
        "GET /a b",
        "get /a",
        "GET /a\\b",
        "GET /café",
        "GET /a\t",
        "GET //",
        "FAKE /a",
    ],
)
def test_unsupported_syntax_does_not_raise_drift(line: str) -> None:
    assert detect({"f": block(line)}, spec({})).results[0].evidence.status == "unsupported"


def test_ambiguous_templates_and_pointer_escaping() -> None:
    paths: dict[str, object] = {
        "/a/{id}": {"get": {}},
        "/{group}/x": {"post": {}},
        "/~": {"get": {}},
    }
    findings = detect({"f": block("GET /a/x") + block("POST /~")}, spec(paths)).results
    assert findings[0].evidence.status == "inconclusive"
    assert findings[0].evidence.candidates == ("/a/{id}", "/{group}/x")
    assert findings[1].evidence.pointer == "/paths/~1~0"


@pytest.mark.parametrize(
    "contract",
    [
        b"{",
        b"[]",
        b'{"openapi":"3.0.0","paths":{}}',
        b'{"openapi":"3.1.0","paths":[]}',
        b'{"openapi":"3.1.0","paths":{"/":{"get":{},"get":{}}}}',
        spec({"/": {"parameters": None}}),
        spec({"bad": {}}),
        spec({"/": None}),
        spec({"/": {"get": []}}),
        spec({"/": {"GET": {}}}),
        b'{"openapi":"3.1.0","paths":{},"x-n":NaN}',
    ],
)
def test_invalid_contract_rejected(contract: bytes) -> None:
    with pytest.raises(ValueError):
        detect({"f": block("GET /")}, contract)


@pytest.mark.parametrize("paths", [{"/x": {"$ref": "other.json"}}, {"/a/{partial}.json": {}}])
def test_incomplete_contract_cannot_produce_missing_path_finding(paths: object) -> None:
    scan = detect({"f": block("GET /absent")}, spec(paths))
    assert scan.inconclusive and scan.limitation
    assert scan.results[0].evidence.status == "inconclusive"


@pytest.mark.parametrize(
    ("raw", "span"),
    [
        (b"> ```http\n> GET /\n> ```", (2, 2)),
        (b"- list\n\n  ~~~http\n  GET /\n  ~~~", (4, 4)),
        (b"```http\nGET /\nHeader: value\n```", (2, 3)),
        (b"```http\nGET /", (2, 2)),
        (b"```http\n```", None),
        (b"```http extra\nGET /\n```", (2, 2)),
    ],
)
def test_unsupported_http_fences(raw: bytes, span: tuple[int, int] | None) -> None:
    scan = detect({"f": raw}, spec({}))
    (finding,) = scan.results
    assert scan.inconclusive and finding.evidence.status == "unsupported"
    assert finding.example.request == span
    assert finding.evidence.reason


def test_prose_html_indented_code_and_other_fences_are_not_requests() -> None:
    raw = b"GET /\n\n    GET /\n\n<!--\n```http\nGET /\n```\n-->\n\n~~~json\nGET /\n~~~"
    scan = detect({"f": raw}, spec({}))
    assert not scan.results and scan.inconclusive and scan.outside_fences == 1


@pytest.mark.parametrize("raw", [b"\xff", b"\xef\xbb\xbf" + block("GET /")])
def test_reject_invalid_markdown_encoding(raw: bytes) -> None:
    with pytest.raises(ValueError):
        detect({"f": raw}, spec({}))
