"""Start the local services together; stop only the child process groups we own."""

import argparse
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path
from types import FrameType

ROOT = Path(__file__).resolve().parents[1]


def configuration(root: Path) -> dict[str, str]:
    values = {"DDD_BACKEND_PORT": "8000", "DDD_FRONTEND_PORT": "5173", "DDD_LOG_LEVEL": "info"}
    env_file = root / ".env"
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            key, separator, value = line.partition("=")
            if not separator or key.strip() not in values:
                raise ValueError(".env accepts only the keys shown in .env.example (KEY=value).")
            values[key.strip()] = value.strip()
    values.update({key: os.environ[key] for key in values if key in os.environ})
    for key in ("DDD_BACKEND_PORT", "DDD_FRONTEND_PORT"):
        if not values[key].isdigit() or not 1024 <= int(values[key]) <= 65535:
            raise ValueError(f"{key} must be a port between 1024 and 65535.")
    if values["DDD_BACKEND_PORT"] == values["DDD_FRONTEND_PORT"]:
        raise ValueError("Frontend and backend ports must differ.")
    if values["DDD_LOG_LEVEL"] not in {"critical", "error", "warning", "info", "debug"}:
        raise ValueError("DDD_LOG_LEVEL must be critical, error, warning, info or debug.")
    return values


def ensure_free(port: int) -> None:
    with socket.socket() as listener:
        # Match Uvicorn's reuse policy so recently closed connections do not block restart.
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind(("127.0.0.1", port))
        except PermissionError as error:
            raise ValueError(f"Permission denied binding loopback port {port}.") from error
        except OSError as error:
            raise ValueError(
                f"Port {port} is unavailable; stop its owner or change .env."
            ) from error


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["dev", "serve"])
    mode = parser.parse_args().mode
    children: list[subprocess.Popen[bytes]] = []
    stopping = False

    def stop(signum: int, frame: FrameType | None) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    try:
        config = configuration(ROOT)
        ensure_free(int(config["DDD_BACKEND_PORT"]))
        if mode == "dev":
            ensure_free(int(config["DDD_FRONTEND_PORT"]))
            if not (ROOT / "web/node_modules/vite").exists():
                raise ValueError("Frontend dependencies missing. Run make install first.")
        elif not (ROOT / "web/dist/index.html").is_file():
            raise ValueError("Built frontend missing. Run make build first.")
        environment = dict(os.environ, **config)
        backend = [
            sys.executable,
            "-m",
            "uvicorn",
            "docs_drift_doctor.api:app",
            "--app-dir",
            "backend",
            "--host",
            "127.0.0.1",
            "--port",
            config["DDD_BACKEND_PORT"],
            "--log-level",
            config["DDD_LOG_LEVEL"],
        ]
        if mode == "dev":
            backend.extend(["--reload", "--reload-dir", "backend/docs_drift_doctor"])
        children.append(
            subprocess.Popen(backend, cwd=ROOT, env=environment, start_new_session=True)
        )
        if mode == "dev":
            npm = shutil.which("npm")
            if npm is None:
                raise ValueError("npm is missing; install Node.js before make dev.")
            children.append(
                subprocess.Popen(
                    [npm, "run", "dev"],
                    cwd=ROOT / "web",
                    env=environment,
                    start_new_session=True,
                )
            )
        port = config["DDD_FRONTEND_PORT"] if mode == "dev" else config["DDD_BACKEND_PORT"]
        print(
            f"Application: http://127.0.0.1:{port}\nCtrl+C stops all launched services.", flush=True
        )
        while not stopping:
            for child in children:
                if child.poll() is not None:
                    print("A service exited; stopping the other service.", file=sys.stderr)
                    return child.returncode or 1
            time.sleep(0.2)
        return 0
    except (OSError, ValueError) as error:
        print(f"Startup failed: {error}", file=sys.stderr)
        return 1
    finally:
        for child in children:
            try:
                os.killpg(child.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
        for child in children:
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.wait()


if __name__ == "__main__":
    raise SystemExit(main())
