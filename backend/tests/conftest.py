"""Pytest fixtures providing an isolated SQLite database and FastAPI TestClient."""

from collections.abc import Generator
from pathlib import Path
import sqlite3
import sys

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.db.database import get_connection, get_db, init_db
from app.main import create_app


@pytest.fixture()
def test_db_path(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Create a fresh temporary SQLite database path for each test."""
    db_path = tmp_path / "test_quizgenius.db"
    upload_dir = tmp_path / "uploads"
    settings = get_settings()
    monkeypatch.setattr(settings, "DATABASE_PATH", db_path)
    monkeypatch.setattr(settings, "UPLOAD_DIR", upload_dir)
    init_db(db_path)
    return db_path


@pytest.fixture()
def client(test_db_path: Path) -> Generator[TestClient, None, None]:
    """Yield a FastAPI TestClient wired to the isolated temporary SQLite DB."""
    app = create_app()

    def override_get_db() -> Generator[sqlite3.Connection, None, None]:
        conn = get_connection(test_db_path)
        try:
            yield conn
        finally:
            conn.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
