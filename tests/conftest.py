import os

import pytest
from fastapi.testclient import TestClient

from app.main import app

# Dataset 3 alternatif x 3 kriteria (Benefit, Cost, Benefit) yang dihitung manual.
X3 = [[7, 9, 9], [8, 7, 8], [9, 6, 7]]
TYPES3 = ["benefit", "cost", "benefit"]


def make_payload(matrix=None, types=None, alts=None, name="Uji"):
    matrix = X3 if matrix is None else matrix
    n = len(matrix[0]) if matrix and matrix[0] else 0
    types = types or (TYPES3 if n == 3 else ["benefit"] * n)
    alts = alts if alts is not None else [f"A{i + 1}" for i in range(len(matrix))]
    return {
        "dataset_name": name,
        "alternatives": alts,
        "criteria": [{"name": f"C{j + 1}", "type": t} for j, t in enumerate(types)],
        "matrix": matrix,
    }


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    keys = ("AUTH_STORAGE_BACKEND", "AUTH_DATA_DIR", "QUESTIONNAIRE_DATA_DIR", "AUTH_SECRET", "BLOB_STORE_ID", "BLOB_READ_WRITE_TOKEN", "VERCEL_OIDC_TOKEN")
    previous = {key: os.environ.get(key) for key in keys}
    os.environ["AUTH_STORAGE_BACKEND"] = "local_json"
    os.environ["AUTH_DATA_DIR"] = str(tmp_path_factory.mktemp("auth-users"))
    os.environ["QUESTIONNAIRE_DATA_DIR"] = str(tmp_path_factory.mktemp("questionnaires"))
    os.environ["AUTH_SECRET"] = "tests-only-auth-secret-that-is-long-enough"
    for key in ("BLOB_STORE_ID", "BLOB_READ_WRITE_TOKEN", "VERCEL_OIDC_TOKEN"):
        os.environ.pop(key, None)

    try:
        with TestClient(app) as test_client:
            response = test_client.post(
                "/api/auth/register",
                json={"name": "Test User", "email": "test@example.com", "password": "test-password-123"},
            )
            assert response.status_code == 201, response.text
            yield test_client
    finally:
        for key, value in previous.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


@pytest.fixture
def payload():
    return make_payload()
