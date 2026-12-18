"""Analytics API routes returning real SQLite metrics for dashboards and charts."""

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.analytics import AnalyticsOverviewResponse
from app.services.analytics_service import build_user_analytics

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get(
    "/overview",
    response_model=AnalyticsOverviewResponse,
    summary="Get real KPIs, accuracy trends, and mastery breakdown from SQLite",
)
def get_analytics_overview(
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> AnalyticsOverviewResponse:
    """Compute real performance analytics for the authenticated user."""
    return build_user_analytics(db, current_user["id"])
