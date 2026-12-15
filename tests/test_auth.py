import json
import os
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import make_payload


def test_register_persists_json_and_never_plaintext_password(client):
    password = "another-secure-password"
    response = client.post(
        "/api/auth/register",
        json={"name": "Another User", "email": "Another@example.com", "password": password},
    )

    assert response.status_code == 201, response.text
    assert response.json()["user"] == {"email": "another@example.com", "name": "Another User"}
    account_files = list(Path(os.environ["AUTH_DATA_DIR"]).glob("*.json"))
    saved_user = next(
        json.loads(path.read_text(encoding="utf-8"))
        for path in account_files
        if json.loads(path.read_text(encoding="utf-8"))["email"] == "another@example.com"
    )
    assert "password_hash" in saved_user
    assert "password_salt" in saved_user
    assert password not in json.dumps(saved_user)


def test_duplicate_registration_is_rejected(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Duplicate", "email": "TEST@example.com", "password": "test-password-123"},
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


def test_login_checks_stored_password_and_sets_http_only_cookie(client):
    response = client.post(
        "/api/auth/login",
        json={"email": "TEST@example.com", "password": "test-password-123"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["email"] == "test@example.com"
    assert "httponly" in response.headers["set-cookie"].lower()

    failed = client.post(
        "/api/auth/login",
        json={"email": "test@example.com", "password": "wrong-password"},
    )
    assert failed.status_code == 401


def test_calculation_api_requires_a_valid_session(client):
    with TestClient(app) as anonymous_client:
        response = anonymous_client.post("/api/v1/calculate", json=make_payload())
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


def test_authenticated_session_can_be_checked_and_logged_out(client):
    with TestClient(app) as session_client:
        register_response = session_client.post(
            "/api/auth/register",
            json={"name": "Session User", "email": "session@example.com", "password": "session-password"},
        )
        assert register_response.status_code == 201, register_response.text
        assert session_client.get("/api/auth/me").json()["user"]["email"] == "session@example.com"
        response = session_client.post("/api/auth/logout")
        assert response.status_code == 200
        assert session_client.get("/api/auth/me").json()["user"] is None
