"""Impor data CSV / Excel menjadi bentuk yang dipakai formulir frontend.

Format berkas yang didukung:
  Baris 1  : sel pertama bebas (mis. 'Alternatif'), sel berikutnya = nama kriteria
  Baris 2  : (opsional) sel pertama 'Jenis'/'Tipe'/'Type', sel berikutnya = Benefit atau Cost
  Baris lain: sel pertama = nama alternatif, sel berikutnya = nilai numerik
Sel nilai yang kosong diteruskan sebagai null agar pengguna melengkapinya di formulir.
"""
from __future__ import annotations

import csv
import io
import math
from pathlib import PurePath
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import Request, urlopen

import pandas as pd

from app.errors import CalculationError

TYPE_ROW_LABELS = {"jenis", "tipe", "type", "jenis kriteria", "tipe kriteria"}
SUPPORTED = {".csv", ".xlsx", ".xlsm"}
MAX_URL_BYTES = 10 * 1024 * 1024


def _google_sheets_csv_url(raw_url: str) -> str:
    parsed = urlparse(raw_url)
    host = parsed.netloc.lower()
    if "docs.google.com" not in host and "sheets.google.com" not in host:
        return raw_url

    parts = [p for p in parsed.path.split("/") if p]
    if "spreadsheets" not in parts:
        return raw_url
    try:
        sheet_id = parts[parts.index("d") + 1]
    except (ValueError, IndexError):
        return raw_url
    gid = parse_qs(parsed.query).get("gid", [None])[0]
    fragment = parse_qs(parsed.fragment.replace("gid=", "")).get("gid")
    if gid is None and "gid=" in parsed.fragment:
        gid = parsed.fragment.split("gid=", 1)[1].split("&", 1)[0]
    qs = urlencode({"format": "csv", **({"gid": gid} if gid else {})})
    return f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?{qs}"


def fetch_table_url(raw_url: str) -> tuple[bytes, str]:
    raw_url = (raw_url or "").strip()
    parsed = urlparse(raw_url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise CalculationError(
            "URL_INVALID",
            "Masukkan tautan HTTP atau HTTPS yang valid.",
        )
    download_url = _google_sheets_csv_url(raw_url)
    req = Request(download_url, headers={"User-Agent": "Entropy-TOPSIS-Calculator/1.0", "Accept": "text/csv,*/*"})
    try:
        with urlopen(req, timeout=20) as response:
            content_type = response.headers.get_content_type()
            final_url = response.geturl()
            content = response.read(MAX_URL_BYTES + 1)
    except Exception as exc:
        raise CalculationError(
            "URL_ACCESS_FAILED",
            "Data melalui tautan tidak dapat diakses. Untuk Google Sheets, pastikan sheet dapat dibagikan "
            "atau dipublikasikan sebagai CSV; Google Forms langsung mungkin tidak dapat dibaca.",
            {"url": raw_url, "reason": str(exc)},
        ) from exc
    if len(content) > MAX_URL_BYTES:
        raise CalculationError("FILE_TOO_LARGE", "Ukuran data dari URL melebihi 10 MB.")

    lower_url = final_url.lower()
    if lower_url.endswith(".xlsx") or lower_url.endswith(".xls"):
        filename = "questionnaire.xlsx"
    elif "text/html" in (content_type or "").lower() or b"<html" in content[:500].lower():
        raise CalculationError(
            "URL_NOT_CSV",
            "Tautan mengembalikan halaman HTML, bukan CSV. Untuk Google Sheets, gunakan tautan Berbagi "
            "yang diizinkan Publik atau Publikasikan lembaran sebagai CSV.",
            {"content_type": content_type},
        )
    else:
        filename = "questionnaire.csv"
    return content, filename


def _read_raw(content: bytes, filename: str) -> pd.DataFrame:
    ext = PurePath(filename or "").suffix.lower()
    if ext not in SUPPORTED:
        raise CalculationError("UNSUPPORTED_FILE", f"Format berkas '{ext or 'tanpa ekstensi'}' tidak didukung. Gunakan .csv atau .xlsx.")
    try:
        if ext == ".csv":
            text = None
            for enc in ("utf-8-sig", "cp1252"):
                try:
                    text = content.decode(enc)
                    break
                except UnicodeDecodeError:
                    continue
            if text is None:
                raise ValueError("encoding tidak dikenali")
            try:
                sep = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|").delimiter
            except csv.Error:
                sep = ","
            return pd.read_csv(io.StringIO(text), header=None, dtype=str, sep=sep, keep_default_na=False)
        return pd.read_excel(io.BytesIO(content), header=None, dtype=str, keep_default_na=False, engine="openpyxl")
    except CalculationError:
        raise
    except Exception as exc:
        raise CalculationError("IMPORT_FAILED", f"Berkas tidak dapat dibaca: {exc}") from exc


def _to_number(raw: str, row: int, col: int) -> float | None:
    s = (raw or "").strip()
    if s == "" or s.lower() == "nan":
        return None
    if "," in s and "." not in s:
        s = s.replace(",", ".")  # desimal gaya Indonesia
    try:
        v = float(s)
    except ValueError:
        raise CalculationError(
            "IMPORT_INVALID_VALUE", f"Nilai '{raw}' pada baris {row + 1}, kolom {col + 1} bukan angka.", {"row": row, "col": col}
        ) from None
    if not math.isfinite(v):
        raise CalculationError("IMPORT_INVALID_VALUE", f"Nilai pada baris {row + 1}, kolom {col + 1} tidak berhingga.", {"row": row, "col": col})
    return v


def parse_table(content: bytes, filename: str) -> dict:
    df = _read_raw(content, filename)
    df = df.map(lambda v: str(v).strip() if v is not None else "")
    df = df.loc[~(df == "").all(axis=1), ~(df == "").all(axis=0)].reset_index(drop=True)
    if df.shape[0] < 2 or df.shape[1] < 2:
        raise CalculationError("IMPORT_EMPTY", "Berkas harus memuat minimal satu baris header kriteria, satu alternatif, dan satu kolom nilai.")

    warnings: list[str] = []
    criteria_names = [c for c in df.iloc[0, 1:].tolist()]
    if any(not c for c in criteria_names):
        raise CalculationError("IMPORT_INVALID_HEADER", "Semua kolom kriteria pada baris pertama harus memiliki nama.")

    start = 1
    types: list[str]
    first = df.iloc[1, 0].strip().lower()
    if first in TYPE_ROW_LABELS:
        types = []
        for j, v in enumerate(df.iloc[1, 1:].tolist()):
            t = v.strip().lower()
            if t in ("benefit", "b", "max", "maks"):
                types.append("benefit")
            elif t in ("cost", "c", "min"):
                types.append("cost")
            else:
                raise CalculationError(
                    "IMPORT_INVALID_TYPE", f"Jenis kriteria '{v}' pada kolom {j + 2} tidak dikenal. Gunakan Benefit atau Cost.", {"col": j + 1}
                )
        start = 2
    else:
        types = ["benefit"] * len(criteria_names)
        warnings.append("Baris jenis kriteria tidak ditemukan; semua kriteria diset Benefit. Periksa dan ubah bila perlu.")

    body = df.iloc[start:]
    if body.empty:
        raise CalculationError("IMPORT_EMPTY", "Tidak ada baris alternatif pada berkas.")
    alternatives = [a for a in body.iloc[:, 0].tolist()]
    if any(not a for a in alternatives):
        raise CalculationError("IMPORT_INVALID_HEADER", "Setiap baris data harus memiliki nama alternatif pada kolom pertama.")

    matrix = [[_to_number(v, start + i, 1 + j) for j, v in enumerate(row[1:])] for i, row in enumerate(body.values.tolist())]

    name = PurePath(filename).stem or "Dataset Impor"
    return {
        "dataset_name": name,
        "alternatives": alternatives,
        "criteria": [{"name": n, "type": t} for n, t in zip(criteria_names, types)],
        "matrix": matrix,
        "warnings": warnings,
    }


def parse_url_table(content: bytes, filename: str, mapping: dict | None = None, preview_only: bool = False) -> dict:
    """Ambil pratinjau dan ubah tabel kuesioner menjadi matriks keputusan.

    Baris header memuat nama alternatif dan kriteria; semua sel numerik di kolom
    kriteria adalah nilai penilaian. Baris dengan alternatif berulang diagregasi
    menggunakan rata-rata per kriteria.
    """
    df = _read_raw(content, filename)
    df = df.map(lambda v: str(v).strip() if v is not None else "")
    df = df.loc[~(df == "").all(axis=1), ~(df == "").all(axis=0)].reset_index(drop=True)
    if df.empty:
        raise CalculationError("IMPORT_EMPTY", "Data dari URL tidak berisi baris.")

    headers = [str(v).strip() for v in df.iloc[0].tolist()]
    preview = df.head(8).fillna("").values.tolist()
    mapping = mapping or {}
    if preview_only:
        return {
            "preview": {
                "headers": headers,
                "rows": preview,
                "row_count": int(df.shape[0]) - 1,
                "column_count": int(df.shape[1]),
            }
        }

    alternative_col = mapping.get("alternative_col")
    header_row = mapping.get("header_row")

    if alternative_col is not None or header_row is not None:
        if alternative_col is None or header_row is None:
            raise CalculationError("URL_MAPPING_INCOMPLETE", "Pilih kolom alternatif dan baris header kriteria.")
        ai, hi = int(alternative_col), int(header_row)
        if ai < 0 or ai >= df.shape[1] or hi < 0 or hi >= df.shape[0]:
            raise CalculationError("URL_MAPPING_INVALID", "Kolom alternatif atau baris header berada di luar data URL.")
        mapped_headers = [str(v).strip() for v in df.iloc[hi].tolist()]
        criterion_columns = [
            j for j, name in enumerate(mapped_headers)
            if j != ai and name and name.casefold() not in {"timestamp", "stempel waktu", "email address", "alamat email"}
        ]
        if not criterion_columns:
            raise CalculationError("URL_NO_CRITERIA", "Baris yang dipilih tidak memiliki header kriteria.")

        rows_by_alternative: dict[str, list[tuple[int, list[float | None]]]] = {}
        numeric_columns: list[int] = []
        for j in criterion_columns:
            values = []
            for row_i in range(hi + 1, len(df)):
                raw = str(df.iat[row_i, j]).strip()
                if raw:
                    try:
                        values.append(_to_number(raw, row_i, j))
                    except CalculationError:
                        continue
            if values:
                numeric_columns.append(j)
        if not numeric_columns:
            raise CalculationError("URL_NO_NUMERIC_DATA", "Tidak ditemukan kolom penilaian numerik pada data setelah baris header.")

        for row_i in range(hi + 1, len(df)):
            alt = str(df.iat[row_i, ai]).strip()
            if not alt:
                continue
            row_values = []
            for j in numeric_columns:
                raw = str(df.iat[row_i, j]).strip()
                row_values.append(_to_number(raw, row_i, j) if raw else None)
            rows_by_alternative.setdefault(alt, []).append((row_i, row_values))

        if not rows_by_alternative:
            raise CalculationError("URL_NO_ALTERNATIVES", "Tidak ditemukan nama alternatif pada kolom yang dipilih.")
        criteria_names = [mapped_headers[j] for j in numeric_columns]
        alternatives = list(rows_by_alternative)
        matrix: list[list[float | None]] = []
        sources: list[list[list[dict]]] = []
        for alt in alternatives:
            alt_rows = rows_by_alternative[alt]
            matrix_row = []
            source_row = []
            for col_pos in range(len(numeric_columns)):
                values = [(row_i, vals[col_pos]) for row_i, vals in alt_rows if vals[col_pos] is not None]
                matrix_row.append(sum(v for _, v in values) / len(values) if values else None)
                source_row.append([{"respondent_index": row_i - hi, "value": v} for row_i, v in values])
            matrix.append(matrix_row)
            sources.append(source_row)
        result = parse_long_result(
            "Hasil Kuesioner URL",
            alternatives,
            criteria_names,
            matrix,
            sources,
            ["Kolom penilaian numerik dibaca langsung; baris responden berulang untuk alternatif yang sama dirata-ratakan."],
        )
    else:
        # Bentuk lebar yang lazim: baris pertama = nama kriteria.
        wide = parse_table(content, filename)
        matrix = wide["matrix"]
        alternatives = wide["alternatives"]
        criteria_names = [c["name"] for c in wide["criteria"]]
        sources = [
            [[{"respondent_index": i + 1, "value": matrix[i][j]}] for j in range(len(criteria_names))]
            for i in range(len(alternatives))
        ]
        result = {
            "dataset_name": wide["dataset_name"],
            "alternatives": alternatives,
            "criteria": wide["criteria"],
            "matrix": matrix,
            "warnings": wide["warnings"] + ["Jika setiap baris adalah satu responden dan kolom adalah kriteria, baris digunakan sebagai alternatif. "
                                                   "Gunakan pemetaan bentuk panjang untuk menggabungkan beberapa responden per alternatif-kriteria."],
            "sources": sources,
        }

    return {
        **result,
        "preview": {"headers": headers, "rows": preview, "row_count": int(df.shape[0]) - 1, "column_count": int(df.shape[1])},
    }


def parse_long_result(dataset_name: str, alternatives: list[str], criteria_names: list[str], matrix: list[list[float | None]], sources: list[list[list[dict]]], warnings: list[str]) -> dict:
    return {
        "dataset_name": dataset_name,
        "alternatives": alternatives,
        "criteria": [{"name": name, "type": "benefit"} for name in criteria_names],
        "matrix": matrix,
        "warnings": warnings,
        "sources": sources,
    }
