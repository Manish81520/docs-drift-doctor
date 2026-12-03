import socket
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from scripts.run import configuration, ensure_free


def test_defaults_and_shell_precedence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    for key in ("DDD_BACKEND_PORT", "DDD_FRONTEND_PORT", "DDD_LOG_LEVEL"):
        monkeypatch.delenv(key, raising=False)
    assert configuration(tmp_path)["DDD_BACKEND_PORT"] == "8000"
    (tmp_path / ".env").write_text("# local\nDDD_BACKEND_PORT=8100\n")
    assert configuration(tmp_path)["DDD_BACKEND_PORT"] == "8100"
    monkeypatch.setenv("DDD_BACKEND_PORT", "8200")
    assert configuration(tmp_path)["DDD_BACKEND_PORT"] == "8200"


@pytest.mark.parametrize("setting", ["DDD_BACKEND_PORT=oops", "DDD_BACKEND_PORT=80", "X=1"])
def test_invalid_configuration(tmp_path: Path, setting: str) -> None:
    (tmp_path / ".env").write_text(setting)
    with pytest.raises(ValueError):
        configuration(tmp_path)


def test_port_probe_allows_reuse_after_shutdown() -> None:
    with patch("scripts.run.socket.socket") as factory:
        listener = factory.return_value.__enter__.return_value
        ensure_free(8000)
    listener.setsockopt.assert_called_once_with(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    listener.bind.assert_called_once_with(("127.0.0.1", 8000))


@pytest.mark.parametrize(
    ("error", "message"),
    [(PermissionError(), "Permission denied"), (OSError(), "Port 8000 is unavailable")],
)
def test_port_probe_explains_startup_failure(error: OSError, message: str) -> None:
    listener = MagicMock()
    listener.bind.side_effect = error
    with patch("scripts.run.socket.socket") as factory:
        factory.return_value.__enter__.return_value = listener
        with pytest.raises(ValueError, match=message):
            ensure_free(8000)
