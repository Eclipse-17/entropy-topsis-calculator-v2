"""Konfigurasi aplikasi dari environment variable (tanpa secret di kode sumber)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


def _split(value: str) -> list[str]:
    return [v.strip().rstrip("/") for v in value.split(",") if v.strip()]


@dataclass(frozen=True)
class Settings:
    app_env: str = "development"
    cors_origins: list[str] = field(default_factory=list)
    cors_origin_regex: str | None = None
    max_alternatives: int = 200
    max_criteria: int = 50
    max_upload_mb: int = 5

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


def get_settings() -> Settings:
    """Dibaca ulang setiap dipanggil agar mudah diuji."""
    return Settings(
        app_env=os.getenv("APP_ENV", "development"),
        cors_origins=_split(os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")),
        cors_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
        max_alternatives=int(os.getenv("MAX_ALTERNATIVES", "200")),
        max_criteria=int(os.getenv("MAX_CRITERIA", "50")),
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "5")),
    )
