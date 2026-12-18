"""Automated tests for Stage 2: health, SQLite schema, authentication, and profile APIs."""

import sqlite3
from pathlib import Path
from fastapi.testclient import TestClient


def test_health_and_database_tables_created(client: TestClient, test_db_path: Path) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body == {
        "status": "ok",
        "app": "QuizGenius AI",
        "database": "connected",
    }

    conn = sqlite3.connect(str(test_db_path))
    tables = {
        row[0]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    }
    conn.close()

    expected_tables = {
        "users",
        "documents",
        "question_sets",
        "questions",
        "quiz_attempts",
        "quiz_answers",
    }
    assert expected_tables.issubset(tables)


def test_register_user_success_and_no_password_leak(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Sharma",
            "email": "Aarav.Sharma@Example.com",
            "password": "Password123",
            "role": "student",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert isinstance(data["access_token"], str) and len(data["access_token"]) > 20
    assert data["user"]["email"] == "aarav.sharma@example.com"
    assert data["user"]["full_name"] == "Aarav Sharma"
    assert data["user"]["role"] == "student"
    assert "password_hash" not in data["user"]
    assert "password" not in data["user"]


def test_register_duplicate_email_and_weak_password(client: TestClient) -> None:
    payload = {
        "full_name": "Priya Verma",
        "email": "priya@example.com",
        "password": "Password123",
        "role": "teacher",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    duplicate = client.post("/api/auth/register", json=payload)
    assert duplicate.status_code == 409

    weak = client.post(
        "/api/auth/register",
        json={
            "full_name": "Weak Pass",
            "email": "weak@example.com",
            "password": "onlyletters",
            "role": "student",
        },
    )
    assert weak.status_code == 422


def test_login_and_protected_me_endpoint(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Neha Patel",
            "email": "neha@example.com",
            "password": "StudyPass99",
            "role": "student",
        },
    )

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "neha@example.com", "password": "WrongPassword1"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/auth/login",
        json={"email": "neha@example.com", "password": "StudyPass99"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    unauth_me = client.get("/api/auth/me")
    assert unauth_me.status_code == 401

    tampered_me = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert tampered_me.status_code == 401

    auth_me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert auth_me.status_code == 200
    assert auth_me.json()["email"] == "neha@example.com"


def test_update_profile_and_change_password(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Rohan Nair",
            "email": "rohan@example.com",
            "password": "InitialPass1",
            "role": "student",
        },
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    profile_res = client.put(
        "/api/users/profile",
        headers=headers,
        json={
            "full_name": "Dr. Rohan Nair",
            "role": "teacher",
            "bio": "Computer Science lecturer preparing NLP quizzes.",
        },
    )
    assert profile_res.status_code == 200
    assert profile_res.json()["full_name"] == "Dr. Rohan Nair"
    assert profile_res.json()["role"] == "teacher"
    assert "NLP quizzes" in profile_res.json()["bio"]

    wrong_pw_res = client.put(
        "/api/users/password",
        headers=headers,
        json={
            "current_password": "WrongOldPassword1",
            "new_password": "NewSecurePass2",
        },
    )
    assert wrong_pw_res.status_code == 400

    pw_res = client.put(
        "/api/users/password",
        headers=headers,
        json={
            "current_password": "InitialPass1",
            "new_password": "NewSecurePass2",
        },
    )
    assert pw_res.status_code == 200

    old_login = client.post(
        "/api/auth/login",
        json={"email": "rohan@example.com", "password": "InitialPass1"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": "rohan@example.com", "password": "NewSecurePass2"},
    )
    assert new_login.status_code == 200
