"""Private JSON records stored locally or in a connected Vercel Blob store."""
from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.errors import AuthError


def blob_enabled() -> bool:
    backend = os.getenv("AUTH_STORAGE_BACKEND", "auto").lower()
    if backend == "local_json":
        return False
    if backend == "vercel_blob":
        return True
    if backend != "auto":
        raise AuthError(503, "AUTH_STORAGE_NOT_CONFIGURED", "AUTH_STORAGE_BACKEND harus local_json, vercel_blob, atau auto.")
    return bool(os.getenv("BLOB_STORE_ID") or os.getenv("BLOB_READ_WRITE_TOKEN") or os.getenv("VERCEL_OIDC_TOKEN"))


def _ensure_storage_configured() -> None:
    if (os.getenv("VERCEL") or os.getenv("AUTH_STORAGE_BACKEND", "auto").lower() == "vercel_blob") and not blob_enabled():
        raise AuthError(
            503,
            "AUTH_STORAGE_NOT_CONFIGURED",
            "Hubungkan private Vercel Blob ke proyek agar data tersimpan permanen.",
        )


def blob_sdk():
    try:
        from vercel import blob
    except ImportError as exc:
        raise AuthError(503, "AUTH_STORAGE_UNAVAILABLE", "Paket penyimpanan Vercel Blob belum terpasang.") from exc
    return blob


async def read_json(blob_path: str, local_path: Path) -> dict[str, Any] | None:
    if blob_enabled():
        blob = blob_sdk()
        try:
            result = await blob.get_blob(blob_path, access="private")
        except blob.BlobNotFoundError:
            return None
        try:
            value = json.loads(result.body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise AuthError(500, "JSON_STORAGE_INVALID", "Data JSON tersimpan tidak dapat dibaca.") from exc
        return value if isinstance(value, dict) else None

    _ensure_storage_configured()
    if not local_path.is_file():
        return None
    try:
        value = await asyncio.to_thread(lambda: json.loads(local_path.read_text(encoding="utf-8")))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise AuthError(500, "JSON_STORAGE_INVALID", "Data JSON tersimpan tidak dapat dibaca.") from exc
    return value if isinstance(value, dict) else None


async def create_json(blob_path: str, local_path: Path, value: dict[str, Any]) -> bool:
    encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if blob_enabled():
        blob = blob_sdk()
        try:
            await blob.put_blob(
                blob_path,
                encoded,
                access="private",
                allow_overwrite=False,
                content_type="application/json",
                cache_control_max_age=0,
            )
        except blob.BlobPreconditionFailedError:
            return False
        return True

    _ensure_storage_configured()

    def write_exclusive() -> bool:
        local_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with local_path.open("x", encoding="utf-8") as data_file:
                data_file.write(encoded.decode("utf-8"))
            return True
        except FileExistsError:
            return False

    return await asyncio.to_thread(write_exclusive)


async def update_json(blob_path: str, local_path: Path, value: dict[str, Any]) -> None:
    encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if blob_enabled():
        blob = blob_sdk()
        await blob.put_blob(
            blob_path,
            encoded,
            access="private",
            allow_overwrite=True,
            content_type="application/json",
            cache_control_max_age=0,
        )
        return

    _ensure_storage_configured()

    def replace_file() -> None:
        local_path.parent.mkdir(parents=True, exist_ok=True)
        temporary_path = local_path.with_name(f".{local_path.name}.{uuid4().hex}.tmp")
        try:
            with temporary_path.open("x", encoding="utf-8") as data_file:
                data_file.write(encoded.decode("utf-8"))
            os.replace(temporary_path, local_path)
        finally:
            if temporary_path.exists():
                temporary_path.unlink()

    await asyncio.to_thread(replace_file)


async def list_json_records(blob_prefix: str, local_root: Path, local_pattern: str) -> list[dict[str, Any]]:
    if blob_enabled():
        blob = blob_sdk()
        records = []
        async for entry in blob.query_blobs(prefix=blob_prefix, page_size=1000):
            if entry.pathname.endswith(".json"):
                record = await read_json(entry.pathname, local_root / "unused.json")
                if record is not None:
                    records.append(record)
        return records

    _ensure_storage_configured()
    paths = await asyncio.to_thread(lambda: list(local_root.glob(local_pattern)))

    def read_records() -> list[dict[str, Any]]:
        records = []
        for path in paths:
            try:
                value = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise AuthError(500, "JSON_STORAGE_INVALID", "Data JSON tersimpan tidak dapat dibaca.") from exc
            if isinstance(value, dict):
                records.append(value)
        return records

    return await asyncio.to_thread(read_records)
