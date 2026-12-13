"""Metode TOPSIS (normalisasi vektor Euclidean).

    rij = xij / √Σi xij²
    yij = wj × rij
    A+  = max(yij) untuk Benefit, min(yij) untuk Cost
    A-  = min(yij) untuk Benefit, max(yij) untuk Cost
    Di+ = √Σj (yij - A+j)²,  Di- = √Σj (yij - A-j)²
    Vi  = Di- / (Di+ + Di-)
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from app.errors import CalculationError

_TINY = np.finfo(np.float64).tiny


@dataclass(frozen=True)
class TopsisResult:
    column_norms: np.ndarray
    normalized: np.ndarray
    weighted: np.ndarray
    ideal_positive: np.ndarray
    ideal_negative: np.ndarray
    distance_positive: np.ndarray
    distance_negative: np.ndarray
    preference: np.ndarray
    ranks: np.ndarray  # peringkat per alternatif (1 = terbaik), ties berbagi peringkat
    order: np.ndarray  # indeks alternatif terurut dari Vi terbesar ke terkecil


def compute_ranks(preference: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Urutkan Vi menurun (stabil). Nilai yang sama (toleransi float) berbagi peringkat (1,2,2,4)."""
    order = np.argsort(-preference, kind="stable")
    ranks = np.zeros(len(preference), dtype=int)
    for pos, idx in enumerate(order):
        if pos > 0 and np.isclose(preference[idx], preference[order[pos - 1]], rtol=1e-12, atol=1e-15):
            ranks[idx] = ranks[order[pos - 1]]
        else:
            ranks[idx] = pos + 1
    return ranks, order


def compute_topsis(matrix, weights, criteria_types, alternatives: list[str] | None = None) -> TopsisResult:
    x = np.asarray(matrix, dtype=np.float64)
    w = np.asarray(weights, dtype=np.float64)
    if x.ndim != 2 or x.size == 0:
        raise CalculationError("EMPTY_DATA", "Matriks keputusan kosong atau bukan matriks 2 dimensi.")
    m, n = x.shape
    if w.shape != (n,) or len(criteria_types) != n:
        raise CalculationError(
            "DIMENSION_MISMATCH",
            "Jumlah bobot dan jenis kriteria harus sama dengan jumlah kolom matriks.",
            {"columns": n, "weights": int(w.size), "types": len(criteria_types)},
        )
    if not (np.all(np.isfinite(x)) and np.all(np.isfinite(w))):
        raise CalculationError("INVALID_VALUE", "Matriks atau bobot mengandung NaN/Infinity.")
    if np.any(x < 0):
        raise CalculationError("NEGATIVE_VALUE", "Matriks mengandung nilai negatif.")
    if np.any(w < 0):
        raise CalculationError("INVALID_WEIGHTS", "Bobot kriteria tidak boleh negatif.")

    types = [str(t).lower() for t in criteria_types]
    bad = [t for t in types if t not in ("benefit", "cost")]
    if bad:
        raise CalculationError("INVALID_CRITERIA_TYPE", f"Jenis kriteria harus 'benefit' atau 'cost', bukan '{bad[0]}'.")
    is_benefit = np.array([t == "benefit" for t in types])

    # 1. Normalisasi vektor
    norms = np.sqrt((x**2).sum(axis=0))
    zero = np.flatnonzero(norms <= _TINY)
    if zero.size:
        raise CalculationError(
            "ZERO_COLUMN",
            "Normalisasi TOPSIS gagal: ada kriteria dengan seluruh nilai nol (penyebut √Σxij² = 0).",
            {"columns": zero.tolist()},
        )
    r = x / norms

    # 2. Normalisasi terbobot
    y = r * w

    # 3. Solusi ideal
    col_max, col_min = y.max(axis=0), y.min(axis=0)
    a_plus = np.where(is_benefit, col_max, col_min)
    a_minus = np.where(is_benefit, col_min, col_max)

    # 4-5. Jarak Euclidean
    d_plus = np.sqrt(((y - a_plus) ** 2).sum(axis=1))
    d_minus = np.sqrt(((y - a_minus) ** 2).sum(axis=1))

    # 6. Nilai preferensi
    denom = d_plus + d_minus
    bad_rows = np.flatnonzero(denom <= _TINY)
    if bad_rows.size:
        names = [alternatives[i] if alternatives else f"#{i + 1}" for i in bad_rows]
        raise CalculationError(
            "ZERO_DENOMINATOR",
            "Nilai preferensi tidak dapat dihitung: Di+ + Di- = 0 untuk alternatif "
            + ", ".join(f"'{n_}'" for n_ in names)
            + ". Biasanya terjadi jika seluruh alternatif identik pada kriteria yang berbobot.",
            {"alternatives": bad_rows.tolist()},
        )
    v = d_minus / denom
    if not np.all(np.isfinite(v)):
        raise CalculationError("NUMERIC_ERROR", "Perhitungan TOPSIS menghasilkan nilai tidak valid (NaN/Infinity).")

    # 7. Ranking
    ranks, order = compute_ranks(v)

    return TopsisResult(
        column_norms=norms,
        normalized=r,
        weighted=y,
        ideal_positive=a_plus,
        ideal_negative=a_minus,
        distance_positive=d_plus,
        distance_negative=d_minus,
        preference=v,
        ranks=ranks,
        order=order,
    )
