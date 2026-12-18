"""Protected user profile and password management routes."""

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user, hash_password, verify_password
from app.db.database import get_db
from app.schemas.auth import (
    PasswordChangeRequest,
    UserProfileUpdateRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/users", tags=["User Profile"])


@router.put(
    "/profile",
    response_model=UserResponse,
    summary="Update full name, role, and bio",
)
def update_profile(
    payload: UserProfileUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> UserResponse:
    """Update the authenticated user's profile details in SQLite."""
    db.execute(
        """
        UPDATE users
        SET full_name = ?, role = ?, bio = ?, updated_at = datetime('now')
        WHERE id = ?
        """,
        (payload.full_name, payload.role, payload.bio, current_user["id"]),
    )
    db.commit()

    updated = db.execute(
        """
        SELECT id, full_name, email, role, bio, created_at, updated_at
        FROM users
        WHERE id = ?
        """,
        (current_user["id"],),
    ).fetchone()
    return UserResponse(**dict(updated))


@router.put(
    "/password",
    summary="Change account password",
)
def change_password(
    payload: PasswordChangeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> dict[str, str]:
    """Verify current password before saving a new bcrypt password hash."""
    row = db.execute(
        "SELECT password_hash FROM users WHERE id = ?",
        (current_user["id"],),
    ).fetchone()

    if row is None or not verify_password(payload.current_password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    new_hash = hash_password(payload.new_password)
    db.execute(
        """
        UPDATE users
        SET password_hash = ?, updated_at = datetime('now')
        WHERE id = ?
        """,
        (new_hash, current_user["id"]),
    )
    db.commit()
    return {"message": "Password updated successfully."}
