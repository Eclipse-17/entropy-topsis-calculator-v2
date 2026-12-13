"""Skema request/response (Pydantic) untuk API Entropy-TOPSIS."""
from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, StrictFloat, field_validator


class CriterionType(str, Enum):
    benefit = "benefit"
    cost = "cost"


class CriterionIn(BaseModel):
    name: str = Field(..., description="Nama kriteria, mis. 'C1: Throughput (Gbps)'")
    type: CriterionType = Field(..., description="Jenis kriteria: benefit (maksimalkan) atau cost (minimalkan)")

    @field_validator("type", mode="before")
    @classmethod
    def _normalize_type(cls, v: Any) -> Any:
        # Terima "Benefit"/"COST" dari klien tanpa mengubah makna.
        return v.strip().lower() if isinstance(v, str) else v


class CalculationRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "dataset_name": "Contoh 3 Alternatif x 3 Kriteria",
                "alternatives": ["A1", "A2", "A3"],
                "criteria": [
                    {"name": "C1", "type": "benefit"},
                    {"name": "C2", "type": "cost"},
                    {"name": "C3", "type": "benefit"},
                ],
                "matrix": [[7, 9, 9], [8, 7, 8], [9, 6, 7]],
            }
        }
    )

    dataset_name: str = Field("Dataset Tanpa Nama", max_length=200, description="Nama dataset / kasus perhitungan")
    alternatives: list[str] = Field(..., description="Daftar nama alternatif (baris matriks)")
    criteria: list[CriterionIn] = Field(..., description="Daftar kriteria beserta jenisnya (kolom matriks)")
    matrix: list[list[StrictFloat | None]] = Field(
        ..., description="Matriks keputusan m x n; baris = alternatif, kolom = kriteria. null dianggap sel kosong."
    )

    @field_validator("dataset_name", mode="before")
    @classmethod
    def _clean_name(cls, v: Any) -> Any:
        if v is None:
            return "Dataset Tanpa Nama"
        if isinstance(v, str):
            return v.strip() or "Dataset Tanpa Nama"
        return v


# ----------------------------------------------------------------------------- Response


class CriterionOut(BaseModel):
    name: str
    type: CriterionType


class InputEcho(BaseModel):
    alternatives: list[str]
    criteria: list[CriterionOut]
    matrix: list[list[float]]


class EntropyOut(BaseModel):
    m: int = Field(..., description="Jumlah alternatif")
    n: int = Field(..., description="Jumlah kriteria")
    k: float = Field(..., description="Konstanta k = 1 / ln(m)")
    decision_matrix: list[list[float]] = Field(..., description="Matriks keputusan awal xij")
    column_sums: list[float] = Field(..., description="Σ xij per kriteria")
    proportion_matrix: list[list[float]] = Field(..., description="pij = xij / Σ xij")
    plogp_matrix: list[list[float]] = Field(..., description="pij × ln(pij); 0 jika pij = 0")
    entropy: list[float] = Field(..., description="ej = -k Σ pij ln pij")
    diversification: list[float] = Field(..., description="dj = 1 - ej")
    diversification_sum: float
    weights: list[float] = Field(..., description="wj = dj / Σ dj")
    weights_sum: float


class TopsisOut(BaseModel):
    column_norms: list[float] = Field(..., description="√Σ xij² per kriteria")
    normalized_matrix: list[list[float]] = Field(..., description="rij = xij / √Σ xij²")
    weighted_matrix: list[list[float]] = Field(..., description="yij = wj × rij")
    ideal_positive: list[float] = Field(..., description="A+ per kriteria")
    ideal_negative: list[float] = Field(..., description="A- per kriteria")
    distance_positive: list[float] = Field(..., description="Di+ per alternatif")
    distance_negative: list[float] = Field(..., description="Di- per alternatif")
    preference: list[float] = Field(..., description="Vi = Di- / (Di+ + Di-) per alternatif")


class RankingItem(BaseModel):
    rank: int
    alternative_index: int
    alternative: str
    distance_positive: float
    distance_negative: float
    preference: float


class CriterionWeight(BaseModel):
    index: int
    name: str
    type: CriterionType
    entropy: float
    diversification: float
    weight: float


class CalculationResponse(BaseModel):
    dataset_name: str
    input: InputEcho
    entropy: EntropyOut
    topsis: TopsisOut
    criteria_weights: list[CriterionWeight]
    ranking: list[RankingItem]
    best_alternative: RankingItem
    warnings: list[str]
    notes: list[str] = Field(..., description="Konvensi/asumsi metodologis yang dipakai perhitungan")


class ErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = {}


class ErrorResponse(BaseModel):
    error: ErrorBody


class ImportResponse(BaseModel):
    dataset_name: str
    alternatives: list[str]
    criteria: list[CriterionOut]
    matrix: list[list[float | None]]
    warnings: list[str]
    sources: list[list[list[dict[str, Any]]]] | None = None
    preview: dict[str, Any] | None = None


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
