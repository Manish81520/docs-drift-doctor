"""Static Markdown/OpenAPI comparison. All inputs are supplied as bytes by the caller."""

import hashlib
import json
import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal, Never

from markdown_it import MarkdownIt

METHODS = frozenset("GET HEAD POST PUT DELETE CONNECT OPTIONS TRACE PATCH".split())
OPENAPI_METHODS = {method.lower() for method in METHODS - {"CONNECT"}}
PATH_METADATA = {
    "summary": str,
    "description": str,
    "servers": list,
    "parameters": list,
    "$ref": str,
}
SEGMENT = re.compile(r"[a-zA-Z0-9._~-]+")
PARAMETER = re.compile(r"\{[a-zA-Z0-9._~-]+\}")
type Status = Literal["DD001", "DD002", "contract_match", "unsupported", "inconclusive"]
type Span = tuple[int, int]


@dataclass(frozen=True)
class Example:
    fence: Span
    request: Span | None
    text: str
    method: str
    path: str
    problem: str


@dataclass(frozen=True)
class Match:
    status: Status
    reason: str
    pointer: str = ""
    allowed_methods: tuple[str, ...] = ()
    candidates: tuple[str, ...] = ()


@dataclass(frozen=True)
class ExampleResult:
    id: str
    file: str
    file_hash: str
    contract_hash: str
    example: Example
    evidence: Match


@dataclass(frozen=True)
class Contract:
    paths: dict[str, tuple[str, ...]]
    canonical_hash: str
    limitation: str


@dataclass(frozen=True)
class Scan:
    snapshot: str
    contract_raw_hash: str
    contract_hash: str
    file_hashes: dict[str, str]
    results: tuple[ExampleResult, ...]
    outside_fences: int
    inconclusive: bool
    limitation: str

    @property
    def findings(self) -> tuple[ExampleResult, ...]:
        return tuple(row for row in self.results if row.evidence.status in {"DD001", "DD002"})


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical(value: object) -> bytes:
    return json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    ).encode()


def valid_path(path: str, *, template: bool = False) -> bool:
    if path == "/":
        return True
    if not path.startswith("/"):
        return False
    parts = path[1:].removesuffix("/").split("/")
    return all(
        part not in {".", ".."}
        and (SEGMENT.fullmatch(part) or (template and PARAMETER.fullmatch(part)))
        for part in parts
    )


def parse_markdown(raw: bytes) -> tuple[list[Example], int]:
    source = raw.decode("utf-8")
    if source.startswith("\ufeff"):
        raise ValueError("Markdown BOM is unsupported")
    examples = []
    outside = 0
    for token in MarkdownIt("commonmark").parse(source):
        if token.level >= 20:
            raise ValueError("Markdown nesting exceeds supported depth")
        if token.type != "fence":
            continue
        info = token.info.split()
        if not info or info[0].lower() != "http":
            outside += 1
            continue
        assert token.map is not None
        start, end = token.map
        lines = token.content.removesuffix("\n").split("\n") if token.content else []
        body = [(start + i + 2, line) for i, line in enumerate(lines) if line.strip(" \t")]
        request = (body[0][0], body[-1][0]) if body else None
        text = "\n".join(line for _, line in body)
        method, _, path = text.partition(" ")
        problem = ""
        if token.level:
            problem = "Nested HTTP fence"
        elif info != ["http"]:
            problem = "Unsupported HTTP fence info"
        elif end - start != len(lines) + 2:
            problem = "Unclosed HTTP fence"
        elif len(body) != 1:
            problem = "Expected exactly one nonempty request line"
        elif method not in METHODS or not valid_path(path):
            problem = "Unsupported method or request target syntax"
        examples.append(Example((start + 1, end), request, text, method, path, problem))
    return examples, outside


def unique_object(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def invalid_constant(value: str) -> Never:
    raise ValueError(f"Invalid JSON constant: {value}")


def parse_contract(raw: bytes) -> Contract:
    data = json.loads(
        raw.decode("utf-8"), object_pairs_hook=unique_object, parse_constant=invalid_constant
    )
    pending: list[tuple[object, int]] = [(data, 1)]
    while pending:
        node, depth = pending.pop()
        if isinstance(node, (list, dict)):
            if depth > 64:
                raise ValueError("OpenAPI nesting exceeds 64 levels")
            children = node.values() if isinstance(node, dict) else node
            pending.extend((child, depth + 1) for child in children)
    if not isinstance(data, dict) or data.get("openapi") != "3.1.0":
        raise ValueError("Expected OpenAPI 3.1.0")
    if not isinstance(data.get("paths"), dict):
        raise ValueError("Expected a paths object")
    paths = {}
    limitations = []
    for path, item in sorted(data["paths"].items()):
        if path.startswith("x-"):
            continue
        if not path.startswith("/") or not isinstance(item, dict):
            raise ValueError(f"Invalid path item: {path}")
        if not valid_path(path, template=True) or "$ref" in item:
            limitations.append(f"Unsupported path pattern or path item reference: {path}")
        methods = []
        for key, value in item.items():
            if key.startswith("x-"):
                continue
            if key in PATH_METADATA:
                if not isinstance(value, PATH_METADATA[key]):
                    raise ValueError(f"Invalid path item field: {key} at {path}")
                continue
            if key not in OPENAPI_METHODS or not isinstance(value, dict):
                raise ValueError(f"Invalid operation: {key} at {path}")
            methods.append(key.upper())
        paths[path] = tuple(sorted(methods))
    return Contract(paths, digest(canonical(data)), "; ".join(limitations))


def compare(example: Example, contract: Contract) -> Match:
    if example.problem:
        return Match("unsupported", example.problem)
    if contract.limitation:
        return Match("inconclusive", contract.limitation)
    path = example.path
    if path not in contract.paths:
        parts = path.split("/")
        candidates = sorted(
            pattern
            for pattern in contract.paths
            if len(pattern.split("/")) == len(parts)
            and all(
                a == b or (b and PARAMETER.fullmatch(a))
                for a, b in zip(pattern.split("/"), parts, strict=True)
            )
        )
        if not candidates:
            return Match("DD001", "No compatible path in the contract", "/paths")
        if len(candidates) > 1:
            return Match(
                "inconclusive",
                "Multiple compatible path templates",
                "/paths",
                candidates=tuple(candidates),
            )
        path = candidates[0]
    methods = contract.paths[path]
    pointer = "/paths/" + path.replace("~", "~0").replace("/", "~1")
    if example.method not in methods:
        return Match("DD002", "Method absent from matched path", pointer, methods)
    return Match(
        "contract_match",
        "Method declared on matched path",
        pointer + "/" + example.method.lower(),
        methods,
    )


def detect(documents: Mapping[str, bytes], openapi: bytes) -> Scan:
    """Compare a named snapshot. Invalid input raises ValueError before returning results."""
    contract = parse_contract(openapi)
    raw_hash = digest(openapi)
    hashes = {name: digest(documents[name]) for name in sorted(documents)}
    snapshot = digest(canonical([hashes, raw_hash]))
    results: list[ExampleResult] = []
    outside = 0
    for name, file_hash in hashes.items():
        examples, count = parse_markdown(documents[name])
        outside += count
        if len(results) + len(examples) > 100:
            raise ValueError("Scan exceeds 100 HTTP examples")
        for example in examples:
            match = compare(example, contract)
            identifier = digest(canonical([snapshot, name, example.fence, match.status]))
            results.append(
                ExampleResult(identifier, name, file_hash, contract.canonical_hash, example, match)
            )
    inconclusive = (
        not results
        or bool(contract.limitation)
        or any(r.evidence.status in {"unsupported", "inconclusive"} for r in results)
    )
    return Scan(
        snapshot,
        raw_hash,
        contract.canonical_hash,
        hashes,
        tuple(results),
        outside,
        inconclusive,
        contract.limitation,
    )
