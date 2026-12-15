"""Ekspor data dan hasil perhitungan (semua tahapan) ke Excel (OpenPyXL)."""
from __future__ import annotations

import io
from datetime import datetime
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HEADER_FILL = PatternFill("solid", fgColor="DCE1FF")
TITLE_FONT = Font(bold=True, size=14, color="0A1128")
SECTION_FONT = Font(bold=True, size=11, color="2563EB")
BOLD = Font(bold=True)
BEST_FILL = PatternFill("solid", fgColor="DCFCE7")
THIN = Side(style="thin", color="CBD5E1")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
NUM_FMT = "0.0000"

# Excel menafsirkan teks berawalan = + - @ sebagai formula → netralkan (CSV/formula injection).
_FORMULA_PREFIXES = ("=", "+", "-", "@")


def _safe(text: Any) -> Any:
    if isinstance(text, str) and text.startswith(_FORMULA_PREFIXES):
        return "'" + text
    return text


def _write_table(ws, top: int, row_labels, col_labels, rows, first_header="Alternatif", number_format=NUM_FMT, best_row=None) -> int:
    """Tulis tabel mulai baris `top`; kembalikan baris kosong berikutnya."""
    ws.cell(top, 1, first_header)
    for j, label in enumerate(col_labels):
        ws.cell(top, 2 + j, _safe(label))
    for c in range(1, len(col_labels) + 2):
        cell = ws.cell(top, c)
        cell.font, cell.fill, cell.border = BOLD, HEADER_FILL, BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for i, label in enumerate(row_labels):
        r = top + 1 + i
        ws.cell(r, 1, _safe(label)).border = BORDER
        for j, v in enumerate(rows[i]):
            cell = ws.cell(r, 2 + j, v if not isinstance(v, str) else _safe(v))
            cell.border = BORDER
            if isinstance(v, (int, float)):
                cell.number_format = number_format
        if best_row is not None and i == best_row:
            for c in range(1, len(col_labels) + 2):
                ws.cell(r, c).fill = BEST_FILL
    return top + len(row_labels) + 2


def _section(ws, row: int, text: str) -> int:
    ws.cell(row, 1, text).font = SECTION_FONT
    return row + 1


def _autowidth(ws, min_w=12, max_w=42) -> None:
    widths: dict[int, int] = {}
    for row in ws.iter_rows():
        for cell in row:
            if cell.value is not None:
                widths[cell.column] = max(widths.get(cell.column, 0), len(str(cell.value)))
    for col, w in widths.items():
        ws.column_dimensions[get_column_letter(col)].width = max(min_w, min(max_w, w + 2))


def build_excel(result: dict[str, Any]) -> bytes:
    inp, ent, top = result["input"], result["entropy"], result["topsis"]
    alts = inp["alternatives"]
    crits = inp["criteria"]
    crit_labels = [c["name"] for c in crits]
    m = ent["m"]
    best = result["best_alternative"]

    wb = Workbook()

    # ---- Ringkasan
    ws = wb.active
    ws.title = "Ringkasan"
    ws["A1"] = "Laporan Entropy-TOPSIS"
    ws["A1"].font = TITLE_FONT
    ws["A2"], ws["B2"] = "Dataset", _safe(result["dataset_name"])
    ws["A3"], ws["B3"] = "Dibuat", datetime.now().strftime("%d-%m-%Y %H:%M")
    ws["A4"], ws["B4"] = "Jumlah alternatif (m)", ent["m"]
    ws["A5"], ws["B5"] = "Jumlah kriteria (n)", ent["n"]
    ws["A6"], ws["B6"] = "Alternatif terbaik", _safe(best["alternative"])
    ws["A7"], ws["B7"] = "Nilai preferensi terbaik (Vi)", best["preference"]
    ws["B7"].number_format = NUM_FMT
    for r in range(2, 8):
        ws.cell(r, 1).font = BOLD
    row = _section(ws, 9, "Peringkat Akhir")
    rank_rows = [[r["rank"], r["alternative"], r["distance_positive"], r["distance_negative"], r["preference"]] for r in result["ranking"]]
    for j, h in enumerate(["Peringkat", "Alternatif", "D+", "D-", "Nilai Preferensi (Vi)"]):
        c = ws.cell(row, 1 + j, h)
        c.font, c.fill, c.border = BOLD, HEADER_FILL, BORDER
    for i, rr in enumerate(rank_rows):
        for j, v in enumerate(rr):
            c = ws.cell(row + 1 + i, 1 + j, _safe(v) if isinstance(v, str) else v)
            c.border = BORDER
            if j >= 2:
                c.number_format = NUM_FMT
            if i == 0:
                c.fill = BEST_FILL
    row += len(rank_rows) + 2
    row = _section(ws, row, "Bobot Kriteria (Entropy)")
    w_rows = [[c["type"].capitalize(), c["entropy"], c["diversification"], c["weight"]] for c in result["criteria_weights"]]
    row = _write_table(ws, row, crit_labels, ["Jenis", "Entropy (ej)", "Diversifikasi (dj)", "Bobot (wj)"], w_rows, first_header="Kriteria")
    if result["warnings"]:
        row = _section(ws, row, "Peringatan")
        for w in result["warnings"]:
            ws.cell(row, 1, w)
            row += 1
        row += 1
    row = _section(ws, row, "Catatan Metodologis")
    for note in result["notes"]:
        ws.cell(row, 1, note)
        row += 1
    _autowidth(ws)
    ws.column_dimensions["A"].width = 30

    # ---- Data Input
    ws = wb.create_sheet("Data Input")
    ws["A1"] = "Data Masukan"
    ws["A1"].font = TITLE_FONT
    ws["A2"], ws["B2"] = "Dataset", _safe(result["dataset_name"])
    ws["A2"].font = BOLD
    types = [["Benefit (maks)" if c["type"] == "benefit" else "Cost (min)" for c in crits]]
    _write_table(
        ws, 4, ["Jenis kriteria"] + alts, crit_labels, types + [[float(v) for v in r] for r in inp["matrix"]],
        first_header="Alternatif / Kriteria", number_format="General",
    )
    _autowidth(ws)
    ws.freeze_panes = "B5"

    # ---- Entropy
    ws = wb.create_sheet("Entropy")
    ws["A1"] = "Perhitungan Metode Entropy"
    ws["A1"].font = TITLE_FONT
    ws["A2"] = f"m = {ent['m']}, n = {ent['n']}, k = 1/ln(m) = {ent['k']:.6f}"
    row = 4
    row = _section(ws, row, "Rumus: pij = xij / Σ xij ;  ej = -k Σ pij ln(pij) ;  dj = 1 - ej ;  wj = dj / Σ dj")
    row += 1
    row = _section(ws, row, "1. Matriks keputusan awal (xij)")
    row = _write_table(ws, row, alts, crit_labels, ent["decision_matrix"], number_format="General")
    row = _section(ws, row, "2. Jumlah kolom (Σ xij)")
    row = _write_table(ws, row, ["Σ xij"], crit_labels, [ent["column_sums"]], first_header="Parameter", number_format="General")
    row = _section(ws, row, "3. Matriks proporsi (pij)")
    row = _write_table(ws, row, alts, crit_labels, ent["proportion_matrix"])
    row = _section(ws, row, "4. Matriks pij × ln(pij)")
    row = _write_table(ws, row, alts, crit_labels, ent["plogp_matrix"])
    row = _section(ws, row, "5. Entropy (ej), diversifikasi (dj), dan bobot (wj)")
    row = _write_table(
        ws, row, ["Entropy (ej)", "Diversifikasi (dj = 1 - ej)", "Bobot (wj)"], crit_labels,
        [ent["entropy"], ent["diversification"], ent["weights"]], first_header="Parameter",
    )
    ws.cell(row - 1, 1, f"Σ dj = {ent['diversification_sum']:.6f}   |   Σ wj = {ent['weights_sum']:.6f}")
    _autowidth(ws)
    ws.column_dimensions["A"].width = 32

    # ---- TOPSIS
    ws = wb.create_sheet("TOPSIS")
    ws["A1"] = "Perhitungan Metode TOPSIS"
    ws["A1"].font = TITLE_FONT
    row = 3
    row = _section(ws, row, "Rumus: rij = xij/√Σxij² ;  yij = wj·rij ;  Di± = √Σ(yij - A±j)² ;  Vi = Di- / (Di+ + Di-)")
    row += 1
    row = _section(ws, row, "1. Matriks ternormalisasi (rij)")
    row = _write_table(ws, row, alts, crit_labels, top["normalized_matrix"])
    row = _section(ws, row, "2. Matriks ternormalisasi terbobot (yij)")
    row = _write_table(ws, row, alts, crit_labels, top["weighted_matrix"])
    row = _section(ws, row, "3. Solusi ideal positif (A+) dan negatif (A-)")
    row = _write_table(
        ws, row, ["A+ (ideal positif)", "A- (ideal negatif)"], crit_labels,
        [top["ideal_positive"], top["ideal_negative"]], first_header="Parameter",
    )
    row = _section(ws, row, "4. Jarak ke solusi ideal dan nilai preferensi")
    row = _write_table(
        ws, row, alts, ["Di+", "Di-", "Vi"],
        [[top["distance_positive"][i], top["distance_negative"][i], top["preference"][i]] for i in range(m)],
        best_row=best["alternative_index"],
    )
    _autowidth(ws)
    ws.column_dimensions["A"].width = 32

    # ---- Ranking
    ws = wb.create_sheet("Ranking")
    ws["A1"] = "Peringkat Akhir (Vi terbesar → terkecil)"
    ws["A1"].font = TITLE_FONT
    _write_table(
        ws, 3, [f"#{r['rank']}" for r in result["ranking"]], ["Alternatif", "D+", "D-", "Nilai Preferensi (Vi)"],
        [[r["alternative"], r["distance_positive"], r["distance_negative"], r["preference"]] for r in result["ranking"]],
        first_header="Peringkat", best_row=0,
    )
    _autowidth(ws)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
