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
                    "name": "Harga",
                    "prompt": "Berapa skor harga?",
                    "response_type": "number",
                    "criterion_type": "cost",
                },
                {
                    "name": "Performa",
                    "prompt": "Bagaimana performanya?",
                    "response_type": "choice",
                    "criterion_type": "benefit",
                    "options": [
                        {"label": "Baik", "score": 4},
                        {"label": "Sangat baik", "score": 5},
                    ],
                },
                {
                    "name": "Catatan",
                    "prompt": "Apa catatan Anda?",
                    "response_type": "text",
                    "criterion_type": "benefit",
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
    price_id, performance_id, note_id = [question["id"] for question in questions]

    for laptop, price, performance, note in [
        ("Laptop A", 10, 4, "Cukup"),
        ("Laptop A", 12, 5, "Bagus"),
        ("Laptop A (Respons 1)", 11, 4, "Cukup"),
    ]:
        response = client.post(
            f"/api/public/questionnaires/{questionnaire_id}/responses",
            json={
                "laptop_name": laptop,
                "answers": {price_id: price, performance_id: performance, note_id: note},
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
        {"name": "Catatan", "type": "benefit", "input_type": "text", "enabled": True},
    ]
    assert data["matrix"] == [[10.0, 4.0, "Cukup"], [12.0, 5.0, "Bagus"], [11.0, 4.0, "Cukup"]]


def test_questionnaire_matrix_requires_two_responses(client):
    questionnaire_id = create_sample_questionnaire(client)
    questions = client.get(f"/api/public/questionnaires/{questionnaire_id}").json()["questions"]
    submitted = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={
            "laptop_name": "Laptop A",
            "answers": {
                questions[0]["id"]: 10,
                questions[1]["id"]: 4,
                questions[2]["id"]: "Catatan",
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
    for laptop in ("Laptop A", "Laptop B", "Laptop C"):
        response = client.post(
            f"/api/public/questionnaires/{questionnaire_id}/responses",
            json={
                "laptop_name": laptop,
                "answers": {
                    questions[0]["id"]: 10,
                    questions[1]["id"]: 4,
                    questions[2]["id"]: "Catatan",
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
    response = client.post(
        f"/api/public/questionnaires/{questionnaire_id}/responses",
        json={
            "laptop_name": "Laptop A",
            "answers": {questions[0]["id"]: 10, questions[1]["id"]: 99, questions[2]["id"]: "Catatan"},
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
