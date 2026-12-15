"""Metode Entropy untuk pembobotan objektif kriteria.

Rumus (sesuai dokumen perencanaan):
    pij = xij / Σi xij
    k   = 1 / ln(m)
    ej  = -k Σi pij ln(pij)         (pij = 0 → kontribusi 0, sesuai limit p·ln p → 0)
    dj  = 1 - ej
    wj  = dj / Σj dj

Catatan: nilai dipakai apa adanya (tanpa transformasi Cost/Benefit). Jenis kriteria hanya
berpengaruh pada penentuan solusi ideal di TOPSIS.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from app.errors import CalculationError

# Toleransi galat floating-point untuk ej yang secara matematis berada di [0, 1].
ENTROPY_TOLERANCE = 1e-9
# Jika Σdj ≤ nilai ini, semua kriteria dianggap seragam sehingga bobot tidak dapat dinormalisasi.
DIVERSIFICATION_SUM_TOLERANCE = 1e-12


@dataclass(frozen=True)
class EntropyResult:
    m: int
    n: int
    k: float
    column_sums: np.ndarray
    proportions: np.ndarray
    plogp: np.ndarray
    entropy: np.ndarray
    diversification: np.ndarray
    weights: np.ndarray


def _as_matrix(matrix) -> np.ndarray:
    x = np.asarray(matrix, dtype=np.float64)
    if x.ndim != 2 or x.size == 0:
        raise CalculationError("EMPTY_DATA", "Matriks keputusan kosong atau bukan matriks 2 dimensi.")
    if not np.all(np.isfinite(x)):
        raise CalculationError("INVALID_VALUE", "Matriks mengandung NaN atau Infinity.")
    if np.any(x < 0):
        raise CalculationError("NEGATIVE_VALUE", "Matriks mengandung nilai negatif; metode Entropy memerlukan nilai ≥ 0.")
    return x


def compute_entropy(matrix) -> EntropyResult:
    x = _as_matrix(matrix)
    m, n = x.shape
    if m < 2:
        raise CalculationError(
            "TOO_FEW_ALTERNATIVES",
            "Jumlah alternatif harus lebih dari satu (m ≥ 2) karena k = 1/ln(m) tidak terdefinisi untuk m = 1.",
            {"m": m},
        )

    # 1. Proporsi
    column_sums = x.sum(axis=0)
    zero_cols = np.flatnonzero(column_sums <= 0)
    if zero_cols.size:
        raise CalculationError(
            "ZERO_COLUMN",
            "Kolom kriteria dengan seluruh nilai nol tidak dapat diproses (Σxij = 0).",
            {"columns": zero_cols.tolist()},
        )
    p = x / column_sums

    # 2. pij × ln(pij) dengan konvensi 0·ln(0) = 0
    plogp = np.zeros_like(p)
    positive = p > 0
    plogp[positive] = p[positive] * np.log(p[positive])

    # 3. Konstanta k dan entropy
    k = 1.0 / np.log(m)
    e = -k * plogp.sum(axis=0)
    if np.any(e < -ENTROPY_TOLERANCE) or np.any(e > 1 + ENTROPY_TOLERANCE):
        raise CalculationError("NUMERIC_ERROR", "Nilai entropy di luar rentang [0, 1]; periksa kembali data masukan.")
    e = np.clip(e, 0.0, 1.0)  # hanya membuang galat pembulatan ~1e-16

    # 4. Derajat diversifikasi
    d = 1.0 - e

    # 5. Bobot
    d_sum = float(d.sum())
    if not np.isfinite(d_sum) or d_sum <= DIVERSIFICATION_SUM_TOLERANCE:
        raise CalculationError(
            "WEIGHTS_NOT_NORMALIZABLE",
            "Bobot kriteria tidak dapat dinormalisasi: seluruh derajat diversifikasi (dj) bernilai nol, "
            "artinya setiap kriteria memiliki nilai yang sama pada semua alternatif sehingga tidak ada informasi pembeda.",
            {"diversification_sum": d_sum},
        )
    w = d / d_sum

    if not (np.all(np.isfinite(p)) and np.all(np.isfinite(w))):
        raise CalculationError("NUMERIC_ERROR", "Perhitungan Entropy menghasilkan nilai tidak valid (NaN/Infinity).")

    return EntropyResult(m=m, n=n, k=float(k), column_sums=column_sums, proportions=p, plogp=plogp, entropy=e, diversification=d, weights=w)
