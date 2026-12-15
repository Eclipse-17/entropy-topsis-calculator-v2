"""Private JSON storage for questionnaire definitions and public responses."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from app.services.json_store import create_json, list_json_records, read_json, update_json


def _root() -> Path:
    return Path(os.getenv("QUESTIONNAIRE_DATA_DIR", ".data/questionnaires"))


def _definition_blob_path(questionnaire_id: str) -> str:
    return f"questionnaires/definitions/{questionnaire_id}.json"


def _definition_local_path(questionnaire_id: str) -> Path:
    return _root() / questionnaire_id / "definition.json"


async def save_definition(questionnaire: dict[str, Any]) -> bool:
    questionnaire_id = questionnaire["id"]
    return await create_json(
        _definition_blob_path(questionnaire_id),
        _definition_local_path(questionnaire_id),
        questionnaire,
    )


async def update_definition(questionnaire: dict[str, Any]) -> None:
    questionnaire_id = questionnaire["id"]
    await update_json(
        _definition_blob_path(questionnaire_id),
        _definition_local_path(questionnaire_id),
        questionnaire,
    )


async def get_definition(questionnaire_id: str) -> dict[str, Any] | None:
    return await read_json(
        _definition_blob_path(questionnaire_id),
        _definition_local_path(questionnaire_id),
    )


async def list_definitions() -> list[dict[str, Any]]:
    definitions = await list_json_records("questionnaires/definitions/", _root(), "*/definition.json")
    return [record for record in definitions if record.get("record_type") == "definition"]


async def save_response(questionnaire_id: str, response: dict[str, Any]) -> bool:
    response_id = response["id"]
    blob_path = f"questionnaires/responses/{questionnaire_id}/{response_id}.json"
    local_path = _root() / questionnaire_id / "responses" / f"{response_id}.json"
    return await create_json(blob_path, local_path, response)


async def list_responses(questionnaire_id: str) -> list[dict[str, Any]]:
    prefix = f"questionnaires/responses/{questionnaire_id}/"
    pattern = f"{questionnaire_id}/responses/*.json"
    responses = await list_json_records(prefix, _root(), pattern)
    return sorted(
        (response for response in responses if response.get("record_type") == "response"),
        key=lambda response: response.get("created_at", ""),
    )
