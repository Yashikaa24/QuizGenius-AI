"""Centralized backend settings loaded safely from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    """Application settings. Secrets are read strictly from backend/.env."""

    APP_NAME: str = "QuizGenius AI"
    APP_ENV: str = "development"
    SECRET_KEY: str = "dev-only-change-me-in-backend-env-before-production-use"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    DATABASE_PATH: Path = BACKEND_DIR / "data" / "quizgenius.db"
    UPLOAD_DIR: Path = BACKEND_DIR / "uploads"
    MAX_PDF_SIZE_MB: int = 15
    HF_QG_MODEL: str = "google/flan-t5-small"
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    @property
    def max_pdf_size_bytes(self) -> int:
        """Maximum allowed PDF upload size in bytes."""
        return self.MAX_PDF_SIZE_MB * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so .env is only parsed once."""
    return Settings()
