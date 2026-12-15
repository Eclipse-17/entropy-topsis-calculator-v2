"""Questionnaire creation, public response collection, and matrix import."""
from __future__ import annotations

import math
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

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
    update_definition,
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


class QuestionInput(BaseModel):
    id: str | None = None
    name: str = Field(min_length=2, max_length=100)
    prompt: str = Field(min_length=3, max_length=300)
    response_type: Literal["number", "choice", "text"]
    criterion_type: Literal["benefit", "cost"] = "benefit"
    is_alternative: bool = False
    is_criterion: bool = False
    options: list[ChoiceOption] = Field(default_factory=list, max_length=20)

    @field_validator("name", "prompt")
    @classmethod
    def clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Isian tidak boleh kosong.")
        return cleaned

    @model_validator(mode="after")
    def validate_question(self):
        if self.is_alternative and self.response_type != "text":
            raise ValueError("Pertanyaan alternatif harus menggunakan jawaban teks.")
        if self.is_alternative and self.is_criterion:
            raise ValueError("Pertanyaan alternatif tidak dapat sekaligus menjadi kriteria.")
        if self.is_criterion and self.response_type == "text":
            raise ValueError("Pertanyaan teks tidak dapat dijadikan kriteria.")
        if self.response_type == "choice":
            if len(self.options) < 2:
                raise ValueError("Pertanyaan pilihan harus memiliki minimal dua opsi.")
            labels = [option.label.casefold() for option in self.options]
            if len(labels) != len(set(labels)):
                raise ValueError("Label opsi tidak boleh sama.")
        elif self.options:
            raise ValueError("Opsi hanya boleh digunakan pada pertanyaan pilihan.")
        return self


class QuestionnaireInput(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=1200)
    questions: list[QuestionInput] = Field(min_length=2, max_length=50)

    @field_validator("title", "description")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def validate_question_roles(self):
        names = [question.name.casefold() for question in self.questions]
        if len(names) != len(set(names)):
            raise ValueError("Nama pertanyaan tidak boleh sama.")
        if sum(question.is_alternative for question in self.questions) != 1:
            raise ValueError("Tandai tepat satu pertanyaan sebagai nama alternatif.")
        if not any(question.is_criterion for question in self.questions):
            raise ValueError("Tandai minimal satu pertanyaan numerik atau pilihan sebagai kriteria.")
        return self


class QuestionnaireResponse(BaseModel):
    answers: dict[str, Any]
    laptop_name: str | None = Field(default=None, max_length=120)

    @field_validator("laptop_name")
    @classmethod
    def clean_legacy_laptop_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Nama laptop tidak boleh kosong.")
        return cleaned


def _normalize_questionnaire(questionnaire: dict[str, Any]) -> dict[str, Any]:
    questions = [dict(question) for question in questionnaire["questions"]]
    is_legacy = not any(
        "is_alternative" in question or "is_criterion" in question
        for question in questions
    )
    if is_legacy:
        for question in questions:
            question["is_alternative"] = False
            question["is_criterion"] = question["response_type"] in {"number", "choice"}
            question.setdefault("criterion_type", "benefit")
            question.setdefault("options", [])
        alternative_id = str(uuid5(UUID(questionnaire["id"]), "legacy-alternative-name"))
        questions.insert(0, {
            "id": alternative_id,
            "name": "Nama Laptop",
            "prompt": "Masukkan nama laptop atau alternatif",
            "response_type": "text",
            "criterion_type": "benefit",
            "is_alternative": True,
            "is_criterion": False,
            "options": [],
        })
    else:
        for question in questions:
            question.setdefault("is_alternative", False)
            question.setdefault("is_criterion", False)
            question.setdefault("criterion_type", "benefit")
            question.setdefault("options", [])
    return {
        **questionnaire,
        "questions": questions,
        "legacy_laptop_field": questionnaire.get("legacy_laptop_field", is_legacy),
    }


def _public_questionnaire(questionnaire: dict[str, Any]) -> dict[str, Any]:
    normalized = _normalize_questionnaire(questionnaire)
    return {
        "id": normalized["id"],
        "title": normalized["title"],
        "description": normalized["description"],
        "questions": normalized["questions"],
    }


async def _owned_questionnaire(questionnaire_id: UUID, owner_email: str) -> dict[str, Any]:
    questionnaire = await get_definition(str(questionnaire_id))
    if questionnaire is None or questionnaire.get("owner_email") != owner_email:
        raise QuestionnaireError(404, "QUESTIONNAIRE_NOT_FOUND", "Kuesioner tidak ditemukan.")
    return questionnaire


def _clean_questions(
    payload: QuestionnaireInput,
    existing_questions: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    existing_ids = {question["id"] for question in existing_questions}
    cleaned = []
    seen_ids = set()
    for question in payload.questions:
        question_id = question.id if question.id in existing_ids else str(uuid4())
        if question_id in seen_ids:
            raise QuestionnaireError(422, "DUPLICATE_QUESTION_ID", "ID pertanyaan tidak boleh sama.")
        seen_ids.add(question_id)
        cleaned.append({
            "id": question_id,
            **question.model_dump(exclude={"id"}),
        })
    return cleaned


def _validate_question_limits(questions: list[dict[str, Any]]) -> None:
    criteria_count = sum(question["is_criterion"] for question in questions)
    max_criteria = get_settings().max_criteria
    if criteria_count > max_criteria:
        raise QuestionnaireError(
            422,
            "TOO_MANY_CRITERIA",
            f"Jumlah kriteria melebihi batas {max_criteria}.",
        )


@private_router.get("")
async def get_my_questionnaires(user: dict[str, str] = Depends(require_session_user)) -> list[dict[str, Any]]:
    questionnaires = [
        questionnaire
        for questionnaire in await list_definitions()
        if questionnaire.get("owner_email") == user["email"]
    ]
    questionnaires.sort(key=lambda item: item.get("created_at", ""), reverse=True)

    results = []
    settings = get_settings()
    for questionnaire in questionnaires:
        normalized = _normalize_questionnaire(questionnaire)
        responses = await list_responses(questionnaire["id"])
        response_count = len(responses)
        criteria_count = sum(question["is_criterion"] for question in normalized["questions"])
        results.append({
            "id": questionnaire["id"],
            "title": questionnaire["title"],
            "description": questionnaire["description"],
            "created_at": questionnaire["created_at"],
            "question_count": len(normalized["questions"]),
            "response_count": response_count,
            "can_import": 2 <= response_count <= settings.max_alternatives and criteria_count > 0,
            "max_alternatives": settings.max_alternatives,
            "criteria_count": criteria_count,
        })
    return results


@private_router.post("", status_code=201)
async def create_questionnaire(
    payload: QuestionnaireInput,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    _validate_question_limits([question.model_dump() for question in payload.questions])
    questionnaire_id = str(uuid4())
    questionnaire = {
        "record_type": "definition",
        "id": questionnaire_id,
        "owner_email": user["email"],
        "title": payload.title,
        "description": payload.description,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "questions": [
            {"id": str(uuid4()), **question.model_dump(exclude={"id"})}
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


@private_router.get("/{questionnaire_id}")
async def get_questionnaire_details(
    questionnaire_id: UUID,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    questionnaire = _normalize_questionnaire(await _owned_questionnaire(questionnaire_id, user["email"]))
    responses = await list_responses(str(questionnaire_id))
    return {
        "id": questionnaire["id"],
        "title": questionnaire["title"],
        "description": questionnaire["description"],
        "questions": questionnaire["questions"],
        "response_count": len(responses),
        "updated_at": questionnaire.get("updated_at", questionnaire["created_at"]),
        "legacy_laptop_field": questionnaire["legacy_laptop_field"],
    }


@private_router.put("/{questionnaire_id}")
async def edit_questionnaire(
    questionnaire_id: UUID,
    payload: QuestionnaireInput,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    existing = await _owned_questionnaire(questionnaire_id, user["email"])
    normalized = _normalize_questionnaire(existing)
    responses = await list_responses(str(questionnaire_id))
    questions = _clean_questions(payload, normalized["questions"])
    _validate_question_limits(questions)

    if responses:
        old_by_id = {question["id"]: question for question in normalized["questions"]}
        new_by_id = {question["id"]: question for question in questions}
        if set(old_by_id) != set(new_by_id) or any(
            old_by_id[question_id]["response_type"] != new_by_id[question_id]["response_type"]
            or old_by_id[question_id]["is_alternative"] != new_by_id[question_id]["is_alternative"]
            or old_by_id[question_id]["is_criterion"] != new_by_id[question_id]["is_criterion"]
            or sorted(option["score"] for option in old_by_id[question_id]["options"])
            != sorted(option["score"] for option in new_by_id[question_id]["options"])
            for question_id in old_by_id
        ):
            raise QuestionnaireError(
                409,
                "QUESTIONNAIRE_SCHEMA_LOCKED",
                "Susunan pertanyaan, peran, jenis jawaban, dan skor opsi dikunci setelah respons masuk. Judul, teks pertanyaan, label opsi, dan tipe Benefit/Cost tetap dapat diedit.",
            )

    updated = {
        **existing,
        "title": payload.title,
        "description": payload.description,
        "questions": questions,
        "legacy_laptop_field": normalized["legacy_laptop_field"],
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await update_definition(updated)
    return {
        "id": updated["id"],
        "title": updated["title"],
        "description": updated["description"],
        "created_at": updated["created_at"],
        "updated_at": updated["updated_at"],
        "question_count": len(questions),
        "response_count": len(responses),
    }


@private_router.get("/{questionnaire_id}/input-matrix")
async def get_questionnaire_matrix(
    questionnaire_id: UUID,
    user: dict[str, str] = Depends(require_session_user),
) -> dict[str, Any]:
    raw_questionnaire = await _owned_questionnaire(questionnaire_id, user["email"])
    questionnaire = _normalize_questionnaire(raw_questionnaire)
    responses = await list_responses(str(questionnaire_id))
    settings = get_settings()
    criteria = [question for question in questionnaire["questions"] if question["is_criterion"]]
    if len(criteria) > settings.max_criteria:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_TOO_MANY_CRITERIA",
            f"Kuesioner memiliki {len(criteria)} kriteria, sedangkan batas perhitungan adalah {settings.max_criteria}.",
        )
    if len(responses) > settings.max_alternatives:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_TOO_LARGE",
            f"Matriks berisi {len(responses)} respons, sedangkan batas perhitungan adalah {settings.max_alternatives} alternatif.",
        )
    if len(responses) < 2:
        raise QuestionnaireError(
            409,
            "QUESTIONNAIRE_NOT_READY",
            f"Minimal dua respons diperlukan untuk menghitung. Saat ini ada {len(responses)} respons.",
        )

    alternative_question = next(question for question in questionnaire["questions"] if question["is_alternative"])
    raw_names = []
    for response in responses:
        name = response["answers"].get(alternative_question["id"])
        if name is None and questionnaire["legacy_laptop_field"]:
            name = response.get("laptop_name")
        if not isinstance(name, str) or not name.strip():
            raise QuestionnaireError(500, "QUESTIONNAIRE_RESPONSE_INVALID", "Nama alternatif pada respons tidak valid.")
        raw_names.append(name.strip())

    normalized_names = [name.casefold() for name in raw_names]
    duplicate_counts = Counter(normalized_names)
    duplicate_indices: defaultdict[str, int] = defaultdict(int)
    alternatives = []
    used_alternatives = set()
    for index, (name, normalized_name) in enumerate(zip(raw_names, normalized_names), start=1):
        display_name = name
        if duplicate_counts[normalized_name] > 1:
            duplicate_indices[normalized_name] += 1
            display_name = f"{name} (Respons {duplicate_indices[normalized_name]})"
        if display_name.casefold() in used_alternatives:
            display_name = f"{display_name} (Responden {index})"
            suffix = 2
            while display_name.casefold() in used_alternatives:
                display_name = f"{name} (Respons {index}-{suffix})"
                suffix += 1
        used_alternatives.add(display_name.casefold())
        alternatives.append(display_name)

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
            for question in criteria
        ],
        "matrix": [
            [response["answers"][question["id"]] for question in criteria]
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
    raw_questionnaire = await get_definition(str(questionnaire_id))
    if raw_questionnaire is None:
        raise QuestionnaireError(404, "QUESTIONNAIRE_NOT_FOUND", "Kuesioner tidak ditemukan atau sudah tidak tersedia.")
    questionnaire = _normalize_questionnaire(raw_questionnaire)
    questions = questionnaire["questions"]
    alternative_question = next(question for question in questions if question["is_alternative"])
    required_ids = {question["id"] for question in questions}
    answers = dict(payload.answers)
    if (
        questionnaire["legacy_laptop_field"]
        and alternative_question["id"] not in answers
        and payload.laptop_name
    ):
        answers[alternative_question["id"]] = payload.laptop_name
    if set(answers) != required_ids:
        raise QuestionnaireError(422, "INCOMPLETE_ANSWERS", "Jawab semua pertanyaan sebelum mengirim.")

    normalized_answers = {}
    for question in questions:
        value = answers[question["id"]]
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
        "laptop_name": normalized_answers[alternative_question["id"]],
        "answers": normalized_answers,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    if not await save_response(str(questionnaire_id), response):
        raise QuestionnaireError(409, "RESPONSE_ID_CONFLICT", "Respons tidak dapat disimpan. Silakan kirim ulang.")
    return {"message": "Terima kasih, jawaban Anda sudah tersimpan."}
