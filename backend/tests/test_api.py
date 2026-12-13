import io

import pytest
from openpyxl import Workbook, load_workbook

from tests.conftest import make_payload
from tests.reference import reference_entropy_topsis


def post(client, payload, path="/api/v1/calculate"):
    return client.post(path, json=payload)


def err_code(resp):
    assert resp.status_code in (400, 422), resp.text
    return resp.json()["error"]["code"]


# ------------------------------------------------------------------ health & docs
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_swagger_and_openapi_available(client):
    assert client.get("/docs").status_code == 200
    paths = client.get("/openapi.json").json()["paths"]
    for p in ("/api/v1/calculate", "/api/health", "/api/v1/export/pdf", "/api/v1/export/excel", "/api/v1/import", "/api/v1/import-url"):
        assert p in paths


# ------------------------------------------------------------------ calculate: happy paths
def test_calculate_returns_full_structure_and_manual_values(client, payload):
    r = post(client, payload)
    assert r.status_code == 200, r.text
    body = r.json()
    assert set(body) >= {"dataset_name", "input", "entropy", "topsis", "criteria_weights", "ranking", "best_alternative", "warnings", "notes"}
    assert set(body["entropy"]) >= {
        "decision_matrix", "proportion_matrix", "plogp_matrix", "entropy", "diversification", "weights", "k", "m", "n",
    }
    assert set(body["topsis"]) >= {
        "normalized_matrix", "weighted_matrix", "ideal_positive", "ideal_negative", "distance_positive", "distance_negative", "preference",
    }
    assert body["entropy"]["weights"] == pytest.approx([0.211474, 0.577053, 0.211474], abs=1e-6)
    assert body["topsis"]["preference"] == pytest.approx([0.180622, 0.649682, 0.819378], abs=1e-6)
    assert [x["alternative"] for x in body["ranking"]] == ["A3", "A2", "A1"]
    assert [x["rank"] for x in body["ranking"]] == [1, 2, 3]
    assert body["best_alternative"]["alternative"] == "A3"
    assert body["entropy"]["weights_sum"] == pytest.approx(1.0)


def test_benefit_cost_case_insensitive_and_generic_dataset(client):
    """Dataset 4x4 bebas (bukan kos): hasil API harus sama dengan referensi murni Python."""
    X = [[12.5, 18, 99.9, 420], [18, 32, 99.95, 580], [16.4, 12, 99.99, 460], [10.2, 25, 99.5, 350]]
    p = make_payload(X, ["Benefit", "COST", "benefit", "Cost"], ["Alpha", "Beta", "Gamma", "Delta"])
    body = post(client, p).json()
    ref = reference_entropy_topsis(X, ["benefit", "cost", "benefit", "cost"])
    assert body["entropy"]["weights"] == pytest.approx(ref["w"], abs=1e-12)
    assert body["topsis"]["preference"] == pytest.approx(ref["v"], abs=1e-12)
    assert body["topsis"]["ideal_positive"] == pytest.approx(ref["a_plus"], abs=1e-12)


def test_zero_value_in_matrix_is_accepted(client):
    p = make_payload([[0, 3, 1], [2, 0, 1], [4, 5, 0]])
    r = post(client, p)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["entropy"]["plogp_matrix"][0][0] == 0.0


def test_homogeneous_criterion_adds_warning(client):
    body = post(client, make_payload([[5, 1, 9], [5, 7, 8], [5, 3, 7]])).json()
    assert body["entropy"]["weights"][0] == pytest.approx(0.0, abs=1e-12)
    assert any("homogen" in w for w in body["warnings"])


def test_larger_dataset(client):
    import random

    rnd = random.Random(1)
    X = [[round(rnd.uniform(1, 100), 2) for _ in range(8)] for _ in range(25)]
    types = ["benefit" if j % 2 == 0 else "cost" for j in range(8)]
    body = post(client, make_payload(X, types)).json()
    assert len(body["ranking"]) == 25
    prefs = [r["preference"] for r in body["ranking"]]
    assert prefs == sorted(prefs, reverse=True)


def test_single_criterion_is_supported(client):
    r = post(client, make_payload([[1], [2], [4]], ["benefit"]))
    assert r.status_code == 200
    assert r.json()["entropy"]["weights"] == pytest.approx([1.0])


# ------------------------------------------------------------------ calculate: invalid data
def test_empty_input(client):
    assert err_code(post(client, {"alternatives": [], "criteria": [], "matrix": []})) == "EMPTY_DATA"


def test_missing_required_fields(client):
    r = post(client, {})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_malformed_json(client):
    r = client.post("/api/v1/calculate", content="{not json", headers={"content-type": "application/json"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_single_alternative(client):
    assert err_code(post(client, make_payload([[1, 2, 3]]))) == "TOO_FEW_ALTERNATIVES"


def test_negative_value_reports_cell(client):
    r = post(client, make_payload([[7, 9, 9], [8, -7, 8], [9, 6, 7]]))
    assert err_code(r) == "NEGATIVE_VALUE"
    assert r.json()["error"]["details"]["cells"] == [{"row": 1, "col": 1}]
    assert "A2" in r.json()["error"]["message"]


def test_empty_cell_reports_cell(client):
    r = post(client, make_payload([[7, None, 9], [8, 7, 8], [9, 6, 7]]))
    assert err_code(r) == "MISSING_VALUE"
    assert r.json()["error"]["details"]["cells"] == [{"row": 0, "col": 1}]


def test_non_numeric_value(client):
    r = post(client, make_payload([[7, "abc", 9], [8, 7, 8], [9, 6, 7]]))
    assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_nan_and_infinity_literals(client):
    for lit in ("NaN", "Infinity"):
        body = '{"alternatives":["A","B"],"criteria":[{"name":"C","type":"benefit"}],"matrix":[[%s],[1]]}' % lit
        r = client.post("/api/v1/calculate", content=body, headers={"content-type": "application/json"})
        assert r.status_code == 422, r.text


def test_all_zero_column(client):
    r = post(client, make_payload([[0, 9, 9], [0, 7, 8], [0, 6, 7]]))
    assert err_code(r) == "ZERO_COLUMN"
    assert r.json()["error"]["details"]["columns"] == [0]


def test_weights_not_normalizable(client):
    assert err_code(post(client, make_payload([[5, 7, 9]] * 3))) == "WEIGHTS_NOT_NORMALIZABLE"


def test_dimension_mismatch(client):
    assert err_code(post(client, make_payload([[1, 2, 3], [4, 5]]))) == "DIMENSION_MISMATCH"
    p = make_payload()
    p["alternatives"] = ["A1", "A2"]
    assert err_code(post(client, p)) == "DIMENSION_MISMATCH"


def test_invalid_criterion_type(client):
    p = make_payload()
    p["criteria"][0]["type"] = "maksimum"
    assert post(client, p).status_code == 422


def test_blank_and_duplicate_names(client):
    p = make_payload()
    p["alternatives"] = ["A1", " ", "A3"]
    assert err_code(post(client, p)) == "EMPTY_NAME"
    p = make_payload()
    p["alternatives"] = ["A1", "a1", "A3"]
    assert err_code(post(client, p)) == "DUPLICATE_NAME"
    p = make_payload()
    p["criteria"][1]["name"] = p["criteria"][0]["name"]
    assert err_code(post(client, p)) == "DUPLICATE_NAME"


def test_size_limit(client, monkeypatch):
    monkeypatch.setenv("MAX_ALTERNATIVES", "2")
    assert err_code(post(client, make_payload())) == "DATA_TOO_LARGE"


def test_error_messages_are_human_readable_indonesian(client):
    msg = post(client, make_payload([[1, 2, 3]])).json()["error"]["message"]
    assert "alternatif" in msg.lower()


# ------------------------------------------------------------------ CORS
def test_cors_allows_configured_origin_only(client):
    ok = client.options(
        "/api/v1/calculate",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    bad = client.options(
        "/api/v1/calculate",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in bad.headers


# ------------------------------------------------------------------ export
def test_export_pdf(client, payload):
    r = post(client, payload, "/api/v1/export/pdf")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF")
    assert "attachment" in r.headers["content-disposition"] and ".pdf" in r.headers["content-disposition"]
    assert len(r.content) > 5000


def test_export_pdf_contains_all_calculation_stages(client, payload):
    import shutil
    import subprocess
    import tempfile

    if not shutil.which("pdftotext"):
        pytest.skip("pdftotext tidak tersedia")
    r = post(client, payload, "/api/v1/export/pdf")
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(r.content)
        f.flush()
        text = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, text=True).stdout
    for token in (
        "Matriks proporsi", "pij × ln(pij)", "Entropy (ej)", "Bobot (wj)", "ternormalisasi (rij)",
        "terbobot (yij)", "Solusi ideal positif", "Peringkat Akhir", "A3", "0.8194",
    ):
        assert token in text, token


def test_export_pdf_wide_matrix_unicode_names(client):
    import random

    rnd = random.Random(3)
    X = [[round(rnd.uniform(1, 50), 2) for _ in range(12)] for _ in range(6)]
    p = make_payload(X, ["benefit", "cost"] * 6, ["Server α", "Ünïcode ✓", "日本語", "A4", "A5", "<b>A6</b> & co"])
    r = post(client, p, "/api/v1/export/pdf")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")


def test_export_excel_contains_stages_and_ranking(client, payload):
    r = post(client, payload, "/api/v1/export/excel")
    assert r.status_code == 200
    assert "spreadsheetml" in r.headers["content-type"]
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Ringkasan", "Data Input", "Entropy", "TOPSIS", "Ranking"]
    ws = wb["Ranking"]
    rows = [[c.value for c in row] for row in ws.iter_rows(min_row=3, max_row=6)]
    assert rows[0][:2] == ["Peringkat", "Alternatif"]
    assert [r_[1] for r_ in rows[1:]] == ["A3", "A2", "A1"]
    assert rows[1][4] == pytest.approx(0.819378, abs=1e-6)
    text = "\n".join(str(c.value) for row in wb["Entropy"].iter_rows() for c in row if c.value is not None)
    for token in ("Matriks proporsi", "pij × ln(pij)", "Bobot (wj)"):
        assert token in text
    text = "\n".join(str(c.value) for row in wb["TOPSIS"].iter_rows() for c in row if c.value is not None)
    for token in ("ternormalisasi (rij)", "terbobot (yij)", "A+", "A-", "Vi"):
        assert token in text


def test_export_excel_neutralizes_formula_injection(client):
    p = make_payload(alts=["=1+1", "+cmd", "ok"])
    wb = load_workbook(io.BytesIO(post(client, p, "/api/v1/export/excel").content))
    values = {c.value for row in wb["Data Input"].iter_rows() for c in row}
    assert "=1+1" not in values and "'=1+1" in values


def test_export_rejects_invalid_data(client):
    for path in ("/api/v1/export/pdf", "/api/v1/export/excel"):
        r = post(client, make_payload([[1, 2, 3]]), path)
        assert r.status_code == 422 and r.json()["error"]["code"] == "TOO_FEW_ALTERNATIVES"


# ------------------------------------------------------------------ import
def _upload(client, name, data, ctype="text/csv"):
    return client.post("/api/v1/import", files={"file": (name, data, ctype)})


def test_import_csv_with_type_row(client):
    csv = "Alternatif,Throughput,Latensi\nJenis,Benefit,Cost\nA1,10,5\nA2,20,\n"
    r = _upload(client, "data.csv", csv)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["alternatives"] == ["A1", "A2"]
    assert b["criteria"] == [{"name": "Throughput", "type": "benefit"}, {"name": "Latensi", "type": "cost"}]
    assert b["matrix"] == [[10.0, 5.0], [20.0, None]]
    assert b["warnings"] == []


def test_import_csv_semicolon_decimal_comma_without_type_row(client):
    r = _upload(client, "x.csv", "Alt;C1;C2\nA;1,5;2\nB;3;4,25\n")
    b = r.json()
    assert b["matrix"] == [[1.5, 2.0], [3.0, 4.25]]
    assert [c["type"] for c in b["criteria"]] == ["benefit", "benefit"]
    assert b["warnings"]


def test_import_xlsx(client):
    wb = Workbook()
    ws = wb.active
    ws.append(["Alt", "C1", "C2"])
    ws.append(["Tipe", "cost", "benefit"])
    ws.append(["X", 1, 2])
    ws.append(["Y", 3, 4])
    buf = io.BytesIO()
    wb.save(buf)
    r = _upload(client, "d.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    assert r.status_code == 200, r.text
    assert r.json()["criteria"][0]["type"] == "cost"
    assert r.json()["matrix"] == [[1.0, 2.0], [3.0, 4.0]]


def test_import_imported_data_can_be_calculated(client):
    csv = "Alt,C1,C2\nJenis,Benefit,Cost\nA,10,5\nB,20,9\nC,15,2\n"
    imp = _upload(client, "d.csv", csv).json()
    payload = {k: imp[k] for k in ("dataset_name", "alternatives", "criteria", "matrix")}
    assert post(client, payload).status_code == 200


def test_url_wide_format_aggregates_repeated_alternatives():
    from app.services.importer import parse_url_table

    csv = "Timestamp,Alternatif,Harga,Jarak\n2026-01-01,Kos A,800,3\n2026-01-02,Kos A,900,4\n2026-01-03,Kos B,700,5\n"
    result = parse_url_table(csv.encode("utf-8"), "questionnaire.csv", {"alternative_col": 1, "header_row": 0})
    assert result["alternatives"] == ["Kos A", "Kos B"]
    assert result["matrix"] == [[850.0, 3.5], [700.0, 5.0]]
    assert result["sources"][0][0] == [{"respondent_index": 1, "value": 800.0}, {"respondent_index": 2, "value": 900.0}]
    assert result["preview"]["row_count"] == 3


def test_url_preview_does_not_require_mapping():
    from app.services.importer import parse_url_table

    result = parse_url_table(b"Timestamp,Alternatif,Harga\n2026-01-01,Kos A,800\n", "answers.csv", preview_only=True)
    assert result["preview"]["headers"] == ["Timestamp", "Alternatif", "Harga"]
    assert result["preview"]["rows"][1] == ["2026-01-01", "Kos A", "800"]


def test_google_sheets_url_is_converted():
    from app.services.importer import _google_sheets_csv_url

    url = "https://docs.google.com/spreadsheets/d/ABC123/edit#gid=456"
    converted = _google_sheets_csv_url(url)
    assert converted == "https://docs.google.com/spreadsheets/d/ABC123/export?format=csv&gid=456"


@pytest.mark.parametrize(
    "name,data,code",
    [
        ("a.txt", "x", "UNSUPPORTED_FILE"),
        ("a.csv", "Alt,C1\nA,abc\nB,2\n", "IMPORT_INVALID_VALUE"),
        ("a.csv", "Alt\nA\n", "IMPORT_EMPTY"),
        ("a.csv", "Alt,C1\nJenis,maybe\nA,1\n", "IMPORT_INVALID_TYPE"),
    ],
)
def test_import_errors(client, name, data, code):
    r = _upload(client, name, data)
    assert r.status_code == 422 and r.json()["error"]["code"] == code, r.text
