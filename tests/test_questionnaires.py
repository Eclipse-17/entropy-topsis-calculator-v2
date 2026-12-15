import json
import os
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def create_sample_questionnaire(client):
    response = client.post(
        "/api/questionnaires",
        json={
            "title": "Laptop untuk kampus",
            "description": "Penilaian laptop",
            "questions": [
                {
                    "name": "Nama Laptop",
                    "prompt": "Tuliskan nama laptop yang Anda nilai",
                    "response_type": "text",
                    "is_alternative": True,
                    "is_criterion": False,
                },
                {
                    "name": "Harga",
                    "prompt": "Berapa skor harga?",
                    "response_type": "number",
                    "criterion_type": "cost",
                    "is_criterion": True,
                },
                {
                    "name": "Performa",
                    "prompt": "Bagaimana performanya?",
                    "response_type": "choice",
                    "criterion_type": "benefit",
                    "is_criterion": True,
                    "options": [
                        {"label": "Baik", "score": 4},
                        {"label": "Sangat baik", "score": 5},
                    ],
                },
                {
                    "name": "Catatan",
                    "prompt": "Apa catatan Anda?",
                    "response_type": "text",
                    "is_criterion": False,
                },
            ],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_public_responses_build_matrix_and_keep_duplicate_laptop_names(client):
    questionnaire_id = create_sample_questionnaire(client)
    listed = client.get("/api/questionnaires")
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["can_import"] is False
    public = client.get(f"/api/public/questionnaires/{questionnaire_id}")
    assert public.status_code == 200
    questions = public.json()["questions"]
    alternative_id, price_id, performance_id, note_id = [question["id"] for question in questions]

    for laptop, price, performance, note in [
        ("Laptop A", 10, 4, "Cukup"),
        ("Laptop A", 12, 5, "Bagus"),
        ("Laptop A (Respons 1)", 11, 4, "Cukup"),
    ]:
        response = client.post(
            f"/api/public/questionnaires/{questionnaire_id}/responses",
            json={
                "laptop_name": laptop,
                "answers": {alternative_id: laptop, price_id: price, performance_id: performance, note_id: note},
            },
        )
        assert response.status_code == 201, response.text

    matrix = client.get(f"/api/questionnaires/{questionnaire_id}/input-matrix")
    assert matrix.status_code == 200
    data = matrix.json()
    assert data["alternatives"] == [
        "Laptop A (Respons 1)",
        "Laptop A (Respons 2)",
        "Laptop A (Respons 1) (Responden 3)",
    ]
    assert data["criteria"] == [
        {"name": "Harga", "type": "cost", "input_type": "number", "enabled": True},
        {"name": "Performa", "type": "benefit", "input_type": "choice", "enabled": True},
    ]
    assert data["matrix"] == [[10.0, 4.0], [12.0, 5.0], [11.0, 4.0]]


def test_questionnaire_matrix_requires_two_responses(client):
    questionnaire_id = create_sample_questionnaire(client)
    questions = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["questions"]
    alternative_id, price_id, performance_id, note_id = [question["id"] for question in questions]
    submitted = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={
            "answers": {
                alternative_id: "Laptop A",
                price_id: 10,
                performance_id: 4,
                note_id: "Catatan",
            },
        },
    )
    assert submitted.status_code == 201, submitted.text
    response = client.get(f"/api/questionnaires/{questionnaire_id}/input-matrix")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "QUESTIONNAIRE_NOT_READY"


def test_questionnaire_matrix_respects_calculation_alternative_limit(client, monkeypatch):
    monkeypatch.setenv("MAX_ALTERNATIVES", "2")
    questionnaire_id = create_sample_questionnaire(client)
    questions = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["questions"]
    alternative_id, price_id, performance_id, note_id = [question["id"] for question in questions]
    for laptop in ("Laptop A", "Laptop B", "Laptop C"):
        response = client.post(
            f"/api/public/questionnaires/{questionnaire_id}/responses",
            json={
                "answers": {
                    alternative_id: laptop,
                    price_id: 10,
                    performance_id: 4,
                    note_id: "Catatan",
                },
            },
        )
        assert response.status_code == 201
    matrix = client.get(f"/api/questionnaires/{questionnaire_id}/input-matrix")
    assert matrix.status_code == 409
    assert matrix.json()["error"]["code"] == "QUESTIONNAIRE_TOO_LARGE"


def test_invalid_choice_score_and_non_owner_matrix_access_are_rejected(client):
    questionnaire_id = create_sample_questionnaire(client)
    questions = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["questions"]
    alternative_id, price_id, performance_id, note_id = [question["id"] for question in questions]
    response = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={
            "answers": {
                alternative_id: "Laptop A",
                price_id: 10,
                performance_id: 99,
                note_id: "Catatan",
            },
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_CHOICE"

    with TestClient(app) as other_client:
        registered = other_client.post(
            "/api/auth/register",
            json={"name": "Other User", "email": "other@example.com", "password": "other-password"},
        )
        assert registered.status_code == 201
        assert other_client.get("/api/questionnaires").json() == []
        hidden = other_client.get(f"/api/questionnaires/{questionnaire_id}/input-matrix")
    assert hidden.status_code == 404


def test_questionnaire_can_be_edited_and_locks_structure_after_responses(client):
    questionnaire_id = create_sample_questionnaire(client)
    detail = client.get(f"/api/questionnaires/{questionnaire_id}")
    assert detail.status_code == 200
    data = detail.json()
    data["title"] = "Laptop untuk kuliah"
    data["questions"][1]["prompt"] = "Berapa biaya laptop ini?"
    edited = client.put(f"/api/questionnaires/{questionnaire_id}", json=data)
    assert edited.status_code == 200, edited.text
    assert client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["title"] == "Laptop untuk kuliah"

    questions = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["questions"]
    response = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={"answers": {
            questions[0]["id"]: "Laptop X",
            questions[1]["id"]: 10,
            questions[2]["id"]: 4,
            questions[3]["id"]: "Catatan",
        }},
    )
    assert response.status_code == 201

    label_edit = client.get(f"/api/questionnaires/{questionnaire_id}").json()
    label_edit["questions"][2]["options"][0]["label"] = "Bagus sekali"
    assert client.put(f"/api/questionnaires/{questionnaire_id}", json=label_edit).status_code == 200

    score_edit = client.get(f"/api/questionnaires/{questionnaire_id}").json()
    score_edit["questions"][2]["options"][0]["score"] = 6
    score_locked = client.put(f"/api/questionnaires/{questionnaire_id}", json=score_edit)
    assert score_locked.status_code == 409

    updated_data = client.get(f"/api/questionnaires/{questionnaire_id}").json()
    updated_data["title"] = "Laptop pilihan mahasiswa"
    updated_data["questions"][1]["response_type"] = "text"
    updated_data["questions"][1]["is_criterion"] = False
    locked = client.put(f"/api/questionnaires/{questionnaire_id}", json=updated_data)
    assert locked.status_code == 409
    assert locked.json()["error"]["code"] == "QUESTIONNAIRE_SCHEMA_LOCKED"

    metadata_edit = client.get(f"/api/questionnaires/{questionnaire_id}").json()
    metadata_edit["title"] = "Laptop pilihan mahasiswa"
    saved = client.put(f"/api/questionnaires/{questionnaire_id}", json=metadata_edit)
    assert saved.status_code == 200
    assert client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["title"] == "Laptop pilihan mahasiswa"


def test_questionnaire_requires_one_text_alternative_and_numeric_criterion(client):
    invalid = client.post(
        "/api/questionnaires",
        json={
            "title": "Kuesioner tidak valid",
            "questions": [
                {"name": "Nama", "prompt": "Nama laptop", "response_type": "text", "is_alternative": False},
                {"name": "Catatan", "prompt": "Catatan", "response_type": "text", "is_criterion": True},
            ],
        },
    )
    assert invalid.status_code == 422


def test_legacy_questionnaire_responses_survive_edit_and_use_alternative_question(client):
    questionnaire_id = str(uuid4())
    criterion_id = str(uuid4())
    created_at = "2026-01-01T00:00:00+00:00"
    legacy_questionnaire = {
        "record_type": "definition",
        "id": questionnaire_id,
        "owner_email": "test@example.com",
        "title": "Kuesioner Lama",
        "description": "",
        "created_at": created_at,
        "questions": [{
            "id": criterion_id,
            "name": "Harga",
            "prompt": "Berapa harganya?",
            "response_type": "number",
            "criterion_type": "cost",
            "options": [],
        }],
    }
    data_root = Path(os.environ["QUESTIONNAIRE_DATA_DIR"])
    definition_path = data_root / questionnaire_id / "definition.json"
    definition_path.parent.mkdir(parents=True)
    definition_path.write_text(json.dumps(legacy_questionnaire), encoding="utf-8")
    response_root = data_root / questionnaire_id / "responses"
    response_root.mkdir()
    (response_root / "legacy.json").write_text(json.dumps({
        "record_type": "response",
        "id": "legacy",
        "questionnaire_id": questionnaire_id,
        "laptop_name": "Laptop Lama",
        "answers": {criterion_id: 10.0},
        "created_at": created_at,
    }), encoding="utf-8")

    public = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()
    alternative_id = public["questions"][0]["id"]
    submitted = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={"answers": {alternative_id: "Laptop Baru", criterion_id: 8}},
    )
    assert submitted.status_code == 201

    detail = client.get(f"/api/questionnaires/{questionnaire_id}").json()
    detail["title"] = "Kuesioner Lama Diperbarui"
    edited = client.put(f"/api/questionnaires/{questionnaire_id}", json=detail)
    assert edited.status_code == 200, edited.text
    matrix = client.get(f"/api/questionnaires/{questionnaire_id}/input-matrix")
    assert matrix.status_code == 200
    assert matrix.json()["alternatives"] == ["Laptop Lama", "Laptop Baru"]
    assert matrix.json()["matrix"] == [[10.0], [8.0]]
