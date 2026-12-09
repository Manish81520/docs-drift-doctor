"""Shared local Protect checks for the CLI and the current in-memory workspace."""

import asyncio
from dataclasses import asdict

from docs_drift_doctor.detection import detect
from docs_drift_doctor.execution import reproduce


async def validate(
    docs: dict[str, bytes], contract: bytes, execute: bool = False
) -> dict[str, object]:
    scan = detect(docs, contract)
    code = 2 if scan.inconclusive else int(bool(scan.findings))
    runs = []
    limitation = scan.limitation
    if execute:
        try:
            async with asyncio.timeout(30):
                for row in scan.results:
                    evidence = await reproduce(row)
                    runs.append(asdict(evidence))
                    if evidence.status in {"blocked", "error"}:
                        code = 2
                    elif evidence.status == "failed":
                        code = max(code, 1)
        except TimeoutError:
            limitation = "Execution deadline exceeded; remaining examples unverified"
            code = 2
    return {
        "schema_version": 1,
        "scope": "Local validation",
        "exit_code": code,
        "execute_demo": execute,
        "scan": asdict(scan),
        "executions": runs,
        "limitation": limitation,
    }
