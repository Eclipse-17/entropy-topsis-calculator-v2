"""Questionnaire creation, public response collection, and matrix import."""
from __future__ import annotations

import math
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator, model_validator

from app.config import get_settings
from app.errors import AuthError
from app.services.auth import require_session_user
from app.services.questionnaire_store import (
    get_definition,
    list_definitions,
    list_responses,
    save_definition,
    save_response,
)

private_router = APIRouter(prefix="/api/questionnaires", tags=["Kuesioner"])
public_router = APIRouter(prefix="/api/public/questionnaires", tags=["Kuesioner Publik"])


class QuestionnaireError(AuthError):
    pass


class ChoiceOption(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    score: float = Field(ge=0)

    @field_validator("label")
    @classmethod
    def clean_label(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Label opsi tidak boleh kosong.")
        return cleaned

    @field_validator("score")
    @classmethod
    def finite_score(cls, value: float) -> float:
        if not math.isfinite(value):
            raise ValueError("Skor opsi harus berupa angka terbatas.")
        return value


class QuestionCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    prompt: str = Field(min_length=3, max_length=300)
    response_type: Literal["number", "choice", "text"]
    criterion_type: Literal["benefit", "cost"]
    options: list[ChoiceOption] = Field(default_factory=list, max_length=20)

    @field_validator("name", "prompt")
    @classmethod
    def clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Isian tidak boleh kosong.")
        return cleaned

    @model_validator(mode="after")
    def validate_options(self):
        if self.response_type == "choice":
            if len(self.options) < 2:
                raise ValueError("Pertanyaan pilihan harus memiliki minimal dua opsi.")
            labels = [option.label.casefold() for option in self.options]
            if len(labels) != len(set(labels)):
                raise ValueError("Label opsi tidak boleh sama.")
        elif self.options:
            raise ValueError("Opsi hanya boleh digunakan pada pertanyaan pilihan.")
        return self


class QuestionnaireCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=600)
    questions: list[QuestionCreate] = Field(min_length=1, max_length=50)

    @field_validator("title", "description")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def unique_criterion_names(self):
        names = [question.name.casefold() for question in self.questions]
        if len(names) != len(set(names)):
            raise ValueError("Nama kriteria/pertanyaan tidak boleh sama.")
        return self


class QuestionnaireResponse(BaseModel):
    laptop_name: str = Field(min_length=1, max_length=120)
    answers: dict[str, Any]

    @field_validator("laptop_name")
    @classmethod
    def clean_laptop_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Nama laptop tidak boleh kosong.")
        return cleaned


def _public_questionnaire(questionnaire: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": questionnaire["id"],
        "title": questionnaire["title"],
        "description": questionnaire["description"],
        "questions": questionnaire["questions"],
    }


async def _owned_questionnaire(questionnaire_id: UUID, owner_email: str) -> dict[str, Any]:
    questionnaire = await get_definition(str(questionnaire_id))
    if questionnaire is None or questionnaire.get("owner_email") != owner_email:
        raise QuestionnaireError(404, "QUESTIONNAIRE_NOT_FOUND", "Kuesioner tidak ditemukan.")
    return questionnaire


@private_router.get("")
async def get_my_questionnaires(user: dict[str, str] = Depends(require_session_user)) -> list[dict[str, Any]]:
    questionnaires = [
        questionnaire
        for questionnaire in await list_definitions()
        if questionnaire.get("owner_email") == user["email"]
    ]
    questionnaires.sort(key=lambda item: item.get("created_at", ""), reverse=True)

    results = []
    max_alternatives = get_settings().max_alternatives
    for questionnaire in questionnaires:
        responses = await list_responses(questionnaire["id"])
        response_count = len(responses)
        results.append({
            "id": questionnaire["id"],
            "title": questionnaire["title"],
            "description": questionnaire["description"],
            "created_at": questionnaire["created_at"],
            "question_count": len(questionnaire["questions"]),
            "response_count": response_count,
            "can_import": 2 <= response_count <= max_alternatives,
            "max_alternatives": max_alternatives,
        })
    return results


@private_router.post("", status_code=201)
async def create_questionnaire(
    payload: QuestionnaireCreate,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    max_criteria = get_settings().max_criteria
    if len(payload.questions) > max_criteria:
        raise QuestionnaireError(
            422,
            "TOO_MANY_QUESTIONS",
            f"Jumlah pertanyaan melebihi batas {max_criteria} kriteria.",
        )
    questionnaire_id = str(uuid4())
    questionnaire = {
        "record_type": "definition",
        "id": questionnaire_id,
        "owner_email": user["email"],
        "title": payload.title,
        "description": payload.description,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "questions": [
            {"id": str(uuid4()), **question.model_dump()}
            for question in payload.questions
        ],
    }
    if not await save_definition(questionnaire):
        raise QuestionnaireError(409, "QUESTIONNAIRE_ID_CONFLICT", "ID kuesioner sudah digunakan. Silakan coba lagi.")
    return {
        "id": questionnaire_id,
        "title": questionnaire["title"],
        "description": questionnaire["description"],
        "created_at": questionnaire["created_at"],
        "question_count": len(questionnaire["questions"]),
        "response_count": 0,
    }


@private_router.get("/{questionnaire_id}/input-matrix")
async def get_questionnaire_matrix(
    questionnaire_id: UUID,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    questionnaire = await _owned_questionnaire(questionnaire_id, user["email"])
    responses = await list_responses(str(questionnaire_id))
    settings = get_settings()
    max_alternatives = settings.max_alternatives
    if len(questionnaire["questions"]) > settings.max_criteria:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_TOO_MANY_CRITERIA",
            f"Kuesioner memiliki {len(questionnaire['questions'])} kriteria, sedangkan batas perhitungan adalah {settings.max_criteria}.",
        )
    if len(responses) > max_alternatives:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_TOO_LARGE",
            f"Matriks berisi {len(responses)} respons, sedangkan batas perhitungan adalah {max_alternatives} alternatif.",
        )
    if len(responses) < 2:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_NOT_READY",
            f"Minimal dua respons diperlukan untuk menghitung. Saat ini ada {len(responses)} respons.",
        )

    normalized_names = [response["laptop_name"].strip().casefold() for response in responses]
    duplicate_counts = Counter(normalized_names)
    duplicate_indices: defaultdict[str, int] = defaultdict(int)
    alternatives = []
    used_alternatives = set()
    for index, (response, normalized) in enumerate(zip(responses, normalized_names), start=1):
        name = response["laptop_name"].strip()
        if duplicate_counts[normalized] > 1:
            duplicate_indices[normalized] += 1
            name = f"{name} (Respons {duplicate_indices[normalized]})"
        if name.casefold() in used_alternatives:
            name = f"{name} (Responden {index})"
            suffix = 2
            while name.casefold() in used_alternatives:
                name = f"{response['laptop_name'].strip()} (Respons {index}-{suffix})"
                suffix += 1
        used_alternatives.add(name.casefold())
        alternatives.append(name)

    questions = questionnaire["questions"]
    return {
        "dataset_name": questionnaire["title"],
        "response_count": len(responses),
        "alternatives": alternatives,
        "criteria": [
            {
                "name": question["name"],
                "type": question["criterion_type"],
                "input_type": question["response_type"],
                "enabled": True,
            }
            for question in questions
        ],
        "matrix": [
            [response["answers"][question["id"]] for question in questions]
            for response in responses
        ],
    }


@public_router.get("/{questionnaire_id}")
async def get_public_questionnaire(questionnaire_id: UUID) -> dict[str, Any]:
    questionnaire = await get_definition(str(questionnaire_id))
    if questionnaire is None:
        raise QuestionnaireError(404, "QUESTIONNAIRE_NOT_FOUND", "Kuesioner tidak ditemukan atau sudah tidak tersedia.")
    return _public_questionnaire(questionnaire)


@public_router.post("/{questionnaire_id}/responses", status_code=201)
async def submit_questionnaire_response(
    questionnaire_id: UUID,
    payload: QuestionnaireResponse,
) -> dict[str, str]:
    questionnaire = await get_definition(str(questionnaire_id))
    if questionnaire is None:
        raise QuestionnaireError(404, "QUESTIONNAIRE_NOT_FOUND", "Kuesioner tidak ditemukan atau sudah tidak tersedia.")

    questions = questionnaire["questions"]
    required_ids = {question["id"] for question in questions}
    if set(payload.answers) != required_ids:
        raise QuestionnaireError(422, "INCOMPLETE_ANSWERS", "Jawab semua pertanyaan sebelum mengirim.")

    normalized_answers = {}
    for question in questions:
        value = payload.answers[question["id"]]
        response_type = question["response_type"]
        if response_type == "text":
            if not isinstance(value, str) or not value.strip() or len(value) > 2000:
                raise QuestionnaireError(422, "INVALID_TEXT_ANSWER", "Jawaban teks wajib diisi dan maksimal 2.000 karakter.")
            normalized_answers[question["id"]] = value.strip()
            continue

        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise QuestionnaireError(422, "INVALID_NUMERIC_ANSWER", "Jawaban angka harus berupa angka nol atau lebih.")
        try:
            numeric_value = float(value)
        except (OverflowError, ValueError):
            raise QuestionnaireError(422, "INVALID_NUMERIC_ANSWER", "Jawaban angka harus berupa angka nol atau lebih.") from None
        if not math.isfinite(numeric_value) or numeric_value < 0:
            raise QuestionnaireError(422, "INVALID_NUMERIC_ANSWER", "Jawaban angka harus berupa angka nol atau lebih.")
        if response_type == "choice" and not any(
            math.isclose(numeric_value, option["score"], rel_tol=0, abs_tol=1e-9)
            for option in question["options"]
        ):
            raise QuestionnaireError(422, "INVALID_CHOICE", "Pilih salah satu opsi yang tersedia.")
        normalized_answers[question["id"]] = numeric_value

    response_id = str(uuid4())
    response = {
        "record_type": "response",
        "id": response_id,
        "questionnaire_id": str(questionnaire_id),
        "laptop_name": payload.laptop_name,
        "answers": normalized_answers,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    if not await save_response(str(questionnaire_id), response):
        raise QuestionnaireError(409, "RESPONSE_ID_CONFLICT", "Respons tidak dapat disimpan. Silakan kirim ulang.")
    return {"message": "Terima kasih, jawaban Anda sudah tersimpan."}
