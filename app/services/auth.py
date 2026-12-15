"""Account storage, password hashing, and signed session helpers."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from pathlib import Path
from typing import Any

from fastapi import Request

from app.errors import AuthError
from app.services.json_store import create_json, read_json

SESSION_COOKIE = "et-session"
SESSION_MAX_AGE = 60 * 60 * 24 * 7
PASSWORD_ITERATIONS = 600_000
_DEV_SESSION_SECRET = secrets.token_bytes(32)


def normalize_email(email: str) -> str:
    return email.strip().lower()


def valid_email(email: str) -> bool:
    return bool(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email))


def create_password_hash(password: str) -> dict[str, str | int]:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS)
    return {
        "password_salt": base64.urlsafe_b64encode(salt).decode("ascii"),
        "password_hash": base64.urlsafe_b64encode(password_hash).decode("ascii"),
        "password_iterations": PASSWORD_ITERATIONS,
    }


def verify_password(password: str, user: dict[str, Any]) -> bool:
    try:
        salt = base64.urlsafe_b64decode(user["password_salt"])
        expected = base64.urlsafe_b64decode(user["password_hash"])
        iterations = int(user["password_iterations"])
    except (KeyError, TypeError, ValueError):
        return False
    if not 100_000 <= iterations <= PASSWORD_ITERATIONS:
        return False

    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(actual, expected)


def _account_path(email: str) -> str:
    key = hashlib.sha256(normalize_email(email).encode("utf-8")).hexdigest()
    return f"accounts/{key}.json"


def _local_account_path(email: str) -> Path:
    data_dir = Path(os.getenv("AUTH_DATA_DIR", ".data/users"))
    return data_dir / _account_path(email).split("/", 1)[1]


async def find_user(email: str) -> dict[str, Any] | None:
    return await read_json(_account_path(email), _local_account_path(email))


async def create_user(user: dict[str, Any]) -> bool:
    path_name = _account_path(user["email"])
    return await create_json(path_name, _local_account_path(user["email"]), user)


def _session_secret() -> bytes:
    configured = os.getenv("AUTH_SECRET")
    if configured:
        secret = configured.encode("utf-8")
        if len(secret) < 32:
            raise AuthError(503, "AUTH_SESSION_NOT_CONFIGURED", "AUTH_SECRET harus memiliki minimal 32 byte.")
        return secret
    if os.getenv("VERCEL"):
        raise AuthError(503, "AUTH_SESSION_NOT_CONFIGURED", "Atur AUTH_SECRET pada environment proyek Vercel.")
    return _DEV_SESSION_SECRET


def create_session(user: dict[str, Any]) -> str:
    payload = {
        "email": user["email"],
        "name": user["name"],
        "expires": int(time.time()) + SESSION_MAX_AGE,
    }
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).rstrip(b"=")
    signature = hmac.new(_session_secret(), encoded, hashlib.sha256).digest()
    return f"{encoded.decode('ascii')}.{base64.urlsafe_b64encode(signature).rstrip(b'=').decode('ascii')}"


def get_session_user(request: Request) -> dict[str, str] | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token or "." not in token:
        return None
    encoded, signature = token.split(".", 1)
    try:
        supplied_signature = base64.urlsafe_b64decode(signature + "=" * (-len(signature) % 4))
        payload_bytes = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        expected_signature = hmac.new(_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
        payload = json.loads(payload_bytes)
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
        return None

    if not hmac.compare_digest(supplied_signature, expected_signature):
        return None
    if not isinstance(payload, dict) or payload.get("expires", 0) <= time.time():
        return None
    email, name = payload.get("email"), payload.get("name")
    if not isinstance(email, str) or not isinstance(name, str):
        return None
    return {"email": email, "name": name}


def require_session_user(request: Request) -> dict[str, str]:
    user = get_session_user(request)
    if user is None:
        raise AuthError(401, "AUTH_REQUIRED", "Silakan masuk untuk menggunakan aplikasi.")
    return user
