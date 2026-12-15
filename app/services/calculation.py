"""Orkestrasi: validasi → Entropy → TOPSIS → respons JSON lengkap."""
from __future__ import annotations

from typing import Any

import numpy as np

from app.config import Settings
from app.schemas.calculation import CalculationRequest
from app.services.entropy import compute_entropy
from app.services.topsis import compute_topsis
from app.utils.validation import ValidatedData, validate_request

NEAR_ZERO_WEIGHT = 1e-9

METHOD_NOTES = [
    "Entropy memakai nilai matriks keputusan apa adanya (tanpa transformasi Cost/Benefit); jenis kriteria hanya dipakai pada penentuan solusi ideal TOPSIS.",
    "TOPSIS menormalisasi matriks keputusan awal xij dengan norma Euclidean kolom (bukan proporsi pij dari Entropy).",
    "Kontribusi pij × ln(pij) untuk pij = 0 dianggap 0 (limit p·ln p → 0).",
    "Alternatif dengan nilai preferensi Vi yang sama berbagi peringkat yang sama.",
]


def _l(a: np.ndarray) -> list:
    return a.tolist()


def calculate_validated(data: ValidatedData) -> dict[str, Any]:
    ent = compute_entropy(data.matrix)
    top = compute_topsis(data.matrix, ent.weights, data.criteria_types, data.alternatives)

    criteria = [{"name": n, "type": t} for n, t in zip(data.criteria_names, data.criteria_types)]

    criteria_weights = [
        {
            "index": j,
            "name": data.criteria_names[j],
            "type": data.criteria_types[j],
            "entropy": float(ent.entropy[j]),
            "diversification": float(ent.diversification[j]),
            "weight": float(ent.weights[j]),
        }
        for j in range(ent.n)
    ]

    ranking = [
        {
            "rank": int(top.ranks[i]),
            "alternative_index": int(i),
            "alternative": data.alternatives[i],
            "distance_positive": float(top.distance_positive[i]),
            "distance_negative": float(top.distance_negative[i]),
            "preference": float(top.preference[i]),
        }
        for i in top.order
    ]

    warnings: list[str] = []
    for cw in criteria_weights:
        if cw["weight"] < NEAR_ZERO_WEIGHT:
            warnings.append(
                f"Kriteria '{cw['name']}' bernilai homogen (entropy ≈ 1) sehingga bobotnya ≈ 0 dan tidak memengaruhi peringkat."
            )

    return {
        "dataset_name": data.dataset_name,
        "input": {"alternatives": data.alternatives, "criteria": criteria, "matrix": _l(data.matrix)},
        "entropy": {
            "m": ent.m,
            "n": ent.n,
            "k": ent.k,
            "decision_matrix": _l(data.matrix),
            "column_sums": _l(ent.column_sums),
            "proportion_matrix": _l(ent.proportions),
            "plogp_matrix": _l(ent.plogp),
            "entropy": _l(ent.entropy),
            "diversification": _l(ent.diversification),
            "diversification_sum": float(ent.diversification.sum()),
            "weights": _l(ent.weights),
            "weights_sum": float(ent.weights.sum()),
        },
        "topsis": {
            "column_norms": _l(top.column_norms),
            "normalized_matrix": _l(top.normalized),
            "weighted_matrix": _l(top.weighted),
            "ideal_positive": _l(top.ideal_positive),
            "ideal_negative": _l(top.ideal_negative),
            "distance_positive": _l(top.distance_positive),
            "distance_negative": _l(top.distance_negative),
            "preference": _l(top.preference),
        },
        "criteria_weights": criteria_weights,
        "ranking": ranking,
        "best_alternative": ranking[0],
        "warnings": warnings,
        "notes": METHOD_NOTES,
    }


def calculate(req: CalculationRequest, settings: Settings | None = None) -> dict[str, Any]:
    """Titik masuk tunggal untuk endpoint, ekspor, dan pengujian."""
    return calculate_validated(validate_request(req, settings))
