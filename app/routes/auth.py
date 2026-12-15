"""Account registration and session endpoints."""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, Field, field_validator

from app.config import get_settings
from app.services.auth import (
    SESSION_COOKIE,
    SESSION_MAX_AGE,
    AuthError,
    create_password_hash,
    create_session,
    create_user,
    find_user,
    get_session_user,
    normalize_email,
    valid_email,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Akun"])


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Nama harus terdiri dari minimal 2 karakter.")
        return cleaned

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        cleaned = normalize_email(value)
        if not valid_email(cleaned):
            raise ValueError("Masukkan alamat email yang valid.")
        return cleaned


class LoginRequest(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)


def _secure_cookie() -> bool:
    return get_settings().is_production or bool(os.getenv("VERCEL"))


def _set_session(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        secure=_secure_cookie(),
        samesite="lax",
        path="/",
    )


def _public_user(user: dict[str, Any]) -> dict[str, str]:
    return {"email": user["email"], "name": user["name"]}


@router.post("/register", status_code=201, summary="Buat akun baru")
async def register(payload: RegisterRequest, response: Response) -> dict[str, Any]:
    user = {
        "email": payload.email,
        "name": payload.name,
        **create_password_hash(payload.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    token = create_session(user)
    if not await create_user(user):
        raise AuthError(409, "EMAIL_ALREADY_REGISTERED", "Email ini sudah terdaftar.")
    _set_session(response, token)
    return {"user": _public_user(user)}


@router.post("/login", summary="Masuk ke akun")
async def login(payload: LoginRequest, response: Response) -> dict[str, Any]:
    email = normalize_email(payload.email)
    user = await find_user(email)
    if user is None or not verify_password(payload.password, user):
        raise AuthError(401, "INVALID_CREDENTIALS", "Email atau kata sandi tidak sesuai.")
    _set_session(response, create_session(user))
    return {"user": _public_user(user)}


@router.get("/me", summary="Periksa sesi saat ini")
def me(request: Request) -> dict[str, Any]:
    user = get_session_user(request)
    return {"user": user}


@router.post("/logout", summary="Keluar dari akun")
def logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(
        key=SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=_secure_cookie(),
        samesite="lax",
    )
    return {"ok": True}
