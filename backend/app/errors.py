"""Error domain dengan kode yang stabil agar mudah ditangani frontend."""
from __future__ import annotations

from typing import Any


class CalculationError(Exception):
    """Kesalahan data atau kondisi matematis yang membuat perhitungan tidak dapat dilanjutkan."""

    status_code = 422

    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = details or {}

    def to_dict(self) -> dict[str, Any]:
        return {"error": {"code": self.code, "message": self.message, "details": self.details}}
