"""Validasi data masukan sebelum perhitungan.

Semua pemeriksaan di sini mengembalikan pesan Bahasa Indonesia yang bisa langsung
ditampilkan frontend, serta `details.cells` (indeks 0-based) agar sel bermasalah dapat disorot.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from app.config import Settings, get_settings
from app.errors import CalculationError
from app.schemas.calculation import CalculationRequest

MAX_LISTED_CELLS = 50


@dataclass(frozen=True)
class ValidatedData:
    dataset_name: str
    alternatives: list[str]
    criteria_names: list[str]
    criteria_types: list[str]  # "benefit" | "cost"
    matrix: np.ndarray  # float64, shape (m, n)


def _cell_label(r: int, c: int, alts: list[str], crits: list[str]) -> str:
    return f"baris {r + 1} ({alts[r]}), kolom {c + 1} ({crits[c]})"


def _cells_error(code: str, title: str, cells: list[tuple[int, int]], alts, crits) -> CalculationError:
    shown = cells[:5]
    labels = "; ".join(_cell_label(r, c, alts, crits) for r, c in shown)
    extra = f" dan {len(cells) - len(shown)} sel lainnya" if len(cells) > len(shown) else ""
    return CalculationError(
        code,
        f"{title}: {labels}{extra}.",
        {"cells": [{"row": r, "col": c} for r, c in cells[:MAX_LISTED_CELLS]]},
    )


def validate_request(req: CalculationRequest, settings: Settings | None = None) -> ValidatedData:
    settings = settings or get_settings()
    alts = [a if isinstance(a, str) else str(a) for a in req.alternatives]
    crit_names = [c.name for c in req.criteria]
    crit_types = [c.type.value for c in req.criteria]
    m, n = len(alts), len(crit_names)

    # 1. Data kosong
    if m == 0 or n == 0 or len(req.matrix) == 0:
        raise CalculationError(
            "EMPTY_DATA",
            "Data masih kosong. Tambahkan minimal 2 alternatif, 1 kriteria, dan isi matriks keputusan.",
        )

    # 2. Jumlah alternatif harus > 1 (k = 1/ln(m) tidak terdefinisi untuk m = 1)
    if m < 2:
        raise CalculationError(
            "TOO_FEW_ALTERNATIVES",
            "Jumlah alternatif harus lebih dari satu (m ≥ 2) karena konstanta k = 1/ln(m) tidak terdefinisi untuk m = 1.",
            {"m": m},
        )

    # 3. Batas ukuran
    if m > settings.max_alternatives or n > settings.max_criteria:
        raise CalculationError(
            "DATA_TOO_LARGE",
            f"Ukuran data melebihi batas: maksimal {settings.max_alternatives} alternatif dan {settings.max_criteria} kriteria.",
            {"m": m, "n": n},
        )

    # 4. Nama
    for idx, name in enumerate(alts):
        if not name.strip():
            raise CalculationError("EMPTY_NAME", f"Nama alternatif ke-{idx + 1} tidak boleh kosong.", {"alternative_index": idx})
    for idx, name in enumerate(crit_names):
        if not name.strip():
            raise CalculationError("EMPTY_NAME", f"Nama kriteria ke-{idx + 1} tidak boleh kosong.", {"criterion_index": idx})
    for label, names in (("alternatif", alts), ("kriteria", crit_names)):
        seen: dict[str, int] = {}
        for idx, name in enumerate(names):
            key = name.strip().casefold()
            if key in seen:
                raise CalculationError(
                    "DUPLICATE_NAME",
                    f"Nama {label} '{name.strip()}' dipakai lebih dari sekali (posisi {seen[key] + 1} dan {idx + 1}). Gunakan nama yang berbeda.",
                    {"indices": [seen[key], idx]},
                )
            seen[key] = idx

    # 5. Dimensi matriks
    if len(req.matrix) != m:
        raise CalculationError(
            "DIMENSION_MISMATCH",
            f"Jumlah baris matriks ({len(req.matrix)}) tidak sama dengan jumlah alternatif ({m}).",
            {"rows": len(req.matrix), "alternatives": m},
        )
    for r, row in enumerate(req.matrix):
        if len(row) != n:
            raise CalculationError(
                "DIMENSION_MISMATCH",
                f"Baris {r + 1} ({alts[r]}) memiliki {len(row)} nilai, tetapi jumlah kriteria adalah {n}.",
                {"row": r, "values": len(row), "criteria": n},
            )

    # 6. Nilai sel
    missing: list[tuple[int, int]] = []
    invalid: list[tuple[int, int]] = []
    negative: list[tuple[int, int]] = []
    data = np.zeros((m, n), dtype=np.float64)
    for r in range(m):
        for c in range(n):
            v = req.matrix[r][c]
            if v is None:
                missing.append((r, c))
            elif not math.isfinite(v):
                invalid.append((r, c))
            elif v < 0:
                negative.append((r, c))
            else:
                data[r, c] = v
    if missing:
        raise _cells_error("MISSING_VALUE", "Terdapat sel yang masih kosong", missing, alts, crit_names)
    if invalid:
        raise _cells_error("INVALID_VALUE", "Nilai harus berupa angka berhingga (bukan NaN/Infinity)", invalid, alts, crit_names)
    if negative:
        raise _cells_error(
            "NEGATIVE_VALUE",
            "Nilai negatif tidak diperbolehkan (proporsi pij harus ≥ 0 agar ln terdefinisi)",
            negative,
            alts,
            crit_names,
        )

    # 7. Kolom yang seluruhnya nol
    zero_cols = [c for c in range(n) if not np.any(data[:, c] > 0)]
    if zero_cols:
        names = ", ".join(f"'{crit_names[c]}'" for c in zero_cols)
        raise CalculationError(
            "ZERO_COLUMN",
            f"Kriteria {names} bernilai nol pada seluruh alternatif sehingga proporsi pij = xij/Σxij tidak dapat dihitung. "
            "Isi minimal satu nilai > 0 atau hapus kriteria tersebut.",
            {"columns": zero_cols},
        )

    return ValidatedData(
        dataset_name=req.dataset_name,
        alternatives=[a.strip() for a in alts],
        criteria_names=[c.strip() for c in crit_names],
        criteria_types=crit_types,
        matrix=data,
    )
