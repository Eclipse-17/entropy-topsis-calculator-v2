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
def client():
    return TestClient(app)


@pytest.fixture
def payload():
    return make_payload()
