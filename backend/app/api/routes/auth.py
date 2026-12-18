"""Authentication routes: register, login, and current user session."""

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.schemas.auth import (
    AuthTokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new student or teacher account",
)
def register_user(
    payload: UserRegisterRequest,
    db: sqlite3.Connection = Depends(get_db),
) -> AuthTokenResponse:
    """Register a user, hash their password with bcrypt, and issue a JWT."""
    existing = db.execute(
        "SELECT id FROM users WHERE email = ?",
        (payload.email,),
    ).fetchone()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    password_hash = hash_password(payload.password)
    cursor = db.execute(
        """
        INSERT INTO users (full_name, email, password_hash, role)
        VALUES (?, ?, ?, ?)
        """,
        (payload.full_name, payload.email, password_hash, payload.role),
    )
    db.commit()

    user_row = db.execute(
        """
        SELECT id, full_name, email, role, bio, created_at, updated_at
        FROM users
        WHERE id = ?
        """,
        (cursor.lastrowid,),
    ).fetchone()

    user_data = dict(user_row)
    token, expires_in = create_access_token(
        user_id=user_data["id"],
        email=user_data["email"],
        role=user_data["role"],
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse(**user_data),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    summary="Authenticate with email and password",
)
def login_user(
    payload: UserLoginRequest,
    db: sqlite3.Connection = Depends(get_db),
) -> AuthTokenResponse:
    """Verify credentials against SQLite and return a signed JWT access token."""
    user_row = db.execute(
        """
        SELECT id, full_name, email, password_hash, role, bio, created_at, updated_at
        FROM users
        WHERE email = ?
        """,
        (payload.email,),
    ).fetchone()

    if user_row is None or not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user_data = {k: user_row[k] for k in user_row.keys() if k != "password_hash"}
    token, expires_in = create_access_token(
        user_id=user_data["id"],
        email=user_data["email"],
        role=user_data["role"],
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse(**user_data),
    )


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the currently authenticated user's profile",
)
def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user extracted from the Bearer JWT."""
    return UserResponse(**current_user)
