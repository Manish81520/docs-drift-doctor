"""CLI for validating explicitly selected local Markdown and OpenAPI bytes."""

import argparse
import asyncio
import json
import os
import stat
import sys
from pathlib import Path

from docs_drift_doctor.detection import parse_contract
from docs_drift_doctor.validation import validate


def read_input(root: Path, name: str, limit: int) -> bytes:
    parts = name.split("/")
    if any(part in {"", ".", ".."} for part in parts):
        raise ValueError("Expected a relative path beneath the input root")
    flags = os.O_RDONLY | os.O_NOFOLLOW
    directory = os.open(root, flags | os.O_DIRECTORY)
    try:
        for part in parts[:-1]:
            child = os.open(part, flags | os.O_DIRECTORY, dir_fd=directory)
            os.close(directory)
            directory = child
        fd = os.open(parts[-1], flags | os.O_NONBLOCK, dir_fd=directory)
        try:
            if not stat.S_ISREG(os.fstat(fd).st_mode):
                raise ValueError("Expected a regular input file")
            with os.fdopen(fd, "rb", closefd=False) as stream:
                data = stream.read(limit + 1)
        finally:
            os.close(fd)
    finally:
        os.close(directory)
    if len(data) > limit:
        raise ValueError("Input exceeds byte limit")
    return data


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["check"])
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--docs", action="append", required=True)
    parser.add_argument("--openapi", required=True)
    parser.add_argument("--execute-demo", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        if len(args.docs) > 20 or len(set(args.docs)) != len(args.docs):
            raise ValueError("Select at most 20 distinct Markdown files")
        docs = {name: read_input(args.root, name, 256 * 1024) for name in args.docs}
        if sum(map(len, docs.values())) > 2 * 1024 * 1024:
            raise ValueError("Combined Markdown exceeds byte limit")
        contract = read_input(args.root, args.openapi, 1024 * 1024)
        if args.execute_demo:
            pin = Path(__file__).resolve().parents[2] / "fixtures/widgets/openapi.json"
            if (
                parse_contract(contract).canonical_hash
                != parse_contract(pin.read_bytes()).canonical_hash
            ):
                raise ValueError("Execution requires the owned Widgets contract")
        result = asyncio.run(validate(docs, contract, args.execute_demo))
        payload = json.dumps(result, ensure_ascii=True, indent=2)
        if args.report:
            with args.report.open("x", encoding="utf-8") as output:
                output.write(payload + "\n")
        else:
            print(payload)
        code = result["exit_code"]
        assert isinstance(code, int)
        return code
    except (ValueError, OSError, RecursionError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
