"""Endpoint perhitungan, ekspor, dan impor."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from app.config import get_settings
from app.errors import CalculationError
from app.schemas.calculation import CalculationRequest, CalculationResponse, ErrorResponse, ImportResponse
from app.services.calculation import calculate
from app.services.auth import require_session_user
from app.services.export_excel import build_excel
from app.services.export_pdf import build_pdf
from app.services.importer import fetch_table_url, parse_table, parse_url_table

router = APIRouter(
    prefix="/api/v1",
    tags=["Perhitungan Entropy-TOPSIS"],
    dependencies=[Depends(require_session_user)],
)

_ERRORS = {422: {"model": ErrorResponse, "description": "Data tidak valid atau kondisi matematis tidak terpenuhi"}}


def _filename(dataset_name: str, ext: str) -> str:
    slug = re.sub(r"[^A-Za-z0-9._-]+", "_", dataset_name).strip("._") or "dataset"
    return f"entropy-topsis_{slug[:60]}_{datetime.now():%Y%m%d}.{ext}"


@router.post(
    "/calculate",
    response_model=CalculationResponse,
    responses=_ERRORS,
    summary="Hitung bobot Entropy dan peringkat TOPSIS",
)
def calculate_endpoint(req: CalculationRequest) -> dict:
    """Memvalidasi data, menghitung Entropy → TOPSIS, dan mengembalikan seluruh tahapan perhitungan."""
    return calculate(req)


@router.post("/export/pdf", responses={**_ERRORS, 200: {"content": {"application/pdf": {}}}}, summary="Ekspor laporan PDF")
def export_pdf(req: CalculationRequest) -> Response:
    """Menghitung ulang dari data masukan lalu menyusun laporan PDF berisi seluruh tahapan dan ranking."""
    result = calculate(req)
    return Response(
        build_pdf(result),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{_filename(result["dataset_name"], "pdf")}"'},
    )


@router.post(
    "/export/excel",
    responses={**_ERRORS, 200: {"content": {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {}}}},
    summary="Ekspor data dan hasil ke Excel",
)
def export_excel(req: CalculationRequest) -> Response:
    result = calculate(req)
    return Response(
        build_excel(result),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{_filename(result["dataset_name"], "xlsx")}"'},
    )


@router.post("/import", response_model=ImportResponse, responses=_ERRORS, summary="Impor data dari CSV atau Excel")
async def import_file(file: UploadFile = File(...)) -> dict:
    """Membaca berkas dan mengembalikan alternatif, kriteria, jenis, dan matriks untuk diisikan ke formulir."""
    limit = get_settings().max_upload_mb * 1024 * 1024
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise CalculationError("FILE_TOO_LARGE", f"Ukuran berkas melebihi batas {get_settings().max_upload_mb} MB.")
    return parse_table(content, file.filename or "")


@router.post("/import-url", responses=_ERRORS, summary="Impor data kuesioner melalui URL")
async def import_url(
    url: str = Form(...),
    alternative_col: int | None = Form(None),
    header_row: int | None = Form(None),
) -> dict:
    content, filename = fetch_table_url(url)
    mapping = None
    if alternative_col is not None or header_row is not None:
        if None in (alternative_col, header_row):
            raise CalculationError(
                "URL_MAPPING_INCOMPLETE",
                "Pilih kolom alternatif dan baris header kriteria.",
            )
        mapping = {
            "alternative_col": alternative_col,
            "header_row": header_row,
        }
    else:
        return parse_url_table(content, filename, preview_only=True)
    return parse_url_table(content, filename, mapping)
