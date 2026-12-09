"""One-line proposals and independent checks against a server-owned snapshot."""

from dataclasses import dataclass
from difflib import unified_diff
from uuid import uuid4

from docs_drift_doctor.detection import METHODS, ExampleResult, Scan, detect, digest, valid_path
from docs_drift_doctor.execution import VALID

RECIPES = {
    ("broken/quickstart.md", 6, "DD001"): "GET /v1/widget/42",
    ("broken/quickstart.md", 12, "DD002"): "POST /v1/widgets/42",
}


@dataclass(frozen=True)
class Patch:
    patch_id: str
    snapshot_id: str
    scan_id: str
    example_id: str
    file: str
    line: int
    origin: str
    replacement: str
    base_hash: str
    contract_hash: str
    candidate_hash: str
    diff: str
    diff_sha256: str


def reconstruct(raw: bytes, row: ExampleResult, replacement: str) -> bytes:
    request = row.example.request
    method, _, path = replacement.partition(" ")
    if (
        not request
        or request[0] != request[1]
        or not row.file.endswith(".md")
        or row.evidence.status not in {"DD001", "DD002"}
        or digest(raw) != row.file_hash
        or len(replacement) > 2048
        or method not in METHODS
        or not valid_path(path)
    ):
        raise ValueError("Expected one supported request line on the current Markdown finding")
    lines = raw.splitlines(keepends=True)
    index = request[0] - 1
    old = lines[index]
    text = old.rstrip(b"\r\n")
    if text != row.example.text.encode() or text == replacement.encode():
        raise ValueError("Source line changed or replacement is identical")
    lines[index] = replacement.encode() + old[len(text) :]
    return b"".join(lines)


def propose(
    raw: bytes, row: ExampleResult, snapshot: str, scan: str, origin: str, replacement: str | None
) -> tuple[Patch, bytes]:
    if origin == "fixture":
        line = row.example.request
        if (
            replacement is not None
            or not line
            or RECIPES.get((row.file, line[0], row.evidence.status)) != row.example.text
        ):
            raise ValueError("No exact fixture recipe")
        replacement = "GET " + VALID
    if replacement is None:
        raise ValueError("Enter a replacement request")
    candidate = reconstruct(raw, row, replacement)
    diff = "".join(
        unified_diff(
            raw.decode().splitlines(True),
            candidate.decode().splitlines(True),
            fromfile="a/" + row.file,
            tofile="b/" + row.file,
        )
    )
    assert row.example.request
    return Patch(
        uuid4().hex,
        snapshot,
        scan,
        row.id,
        row.file,
        row.example.request[0],
        origin,
        replacement,
        row.file_hash,
        row.contract_hash,
        digest(candidate),
        diff,
        digest(diff.encode()),
    ), candidate


def check_candidate(
    docs: dict[str, bytes], contract: bytes, base: Scan, row: ExampleResult, patch: Patch
) -> tuple[bytes, ExampleResult]:
    candidate = reconstruct(docs[row.file], row, patch.replacement)
    if digest(candidate) != patch.candidate_hash or digest(contract) != base.contract_raw_hash:
        raise ValueError("Candidate or contract hash changed")
    # Independently bound the byte delta even if the proposal builder changes later.
    original_lines = docs[row.file].splitlines(keepends=True)
    candidate_lines = candidate.splitlines(keepends=True)
    index = patch.line - 1
    if (
        patch.file != row.file
        or patch.example_id != row.id
        or patch.base_hash != row.file_hash
        or patch.contract_hash != base.contract_hash
        or len(candidate_lines) != len(original_lines)
        or original_lines[:index] != candidate_lines[:index]
        or original_lines[index + 1 :] != candidate_lines[index + 1 :]
    ):
        raise ValueError("Candidate changes bytes outside the reviewed request")
    ending = original_lines[index][len(row.example.text.encode()) :]
    if candidate_lines[index] != patch.replacement.encode() + ending:
        raise ValueError("Request bytes disagree with the review")
    scan = detect({**docs, row.file: candidate}, contract)
    before = {(r.file, r.example.fence): r for r in base.results}
    after = {(r.file, r.example.fence): r for r in scan.results}
    key = (row.file, row.example.fence)
    if before.keys() != after.keys() or scan.outside_fences != base.outside_fences:
        raise ValueError("Example coverage changed")
    target = after[key]
    if target.evidence.status != "contract_match":
        raise ValueError("Target contract finding remains")
    for location, original in before.items():
        other = after[location]
        if location != key and (
            original.example != other.example or original.evidence != other.evidence
        ):
            raise ValueError("Unrelated example or finding changed")
    return candidate, target
