"""FastAPI application entry point for QuizGenius AI."""

from contextlib import asynccontextmanager
import sqlite3

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import analytics, auth, documents, questions, quizzes, users
from app.core.config import get_settings
from app.db.database import get_db, init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite tables and upload directories on server startup."""
    init_db()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="AI-Based Automatic Question Generation and Smart Quiz System Using NLP",
        version="0.2.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health", tags=["System"])
    def health_check(db: sqlite3.Connection = Depends(get_db)) -> dict[str, str]:
        """Verify the API server and SQLite database are responsive."""
        db.execute("SELECT 1").fetchone()
        return {
            "status": "ok",
            "app": settings.APP_NAME,
            "database": "connected",
        }

    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(documents.router)
    app.include_router(questions.router)
    app.include_router(quizzes.router)
    app.include_router(analytics.router)
    return app


app = create_app()
