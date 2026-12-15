"""Ekspor laporan perhitungan lengkap ke PDF (ReportLab)."""
from __future__ import annotations

import io
from datetime import datetime
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
MAX_COLS_PER_TABLE = 7  # kolom kriteria per tabel; kriteria lebih banyak dipecah ke tabel lanjutan

NAVY = colors.HexColor("#0A1128")
ELECTRIC = colors.HexColor("#2563EB")
CYAN = colors.HexColor("#06B6D4")
HEADER_BG = colors.HexColor("#E8EEF7")
GRID = colors.HexColor("#CBD5E1")
BENEFIT = colors.HexColor("#10B981")
COST = colors.HexColor("#E11D48")
BEST_BG = colors.HexColor("#DCFCE7")

_fonts_ready = False
BASE, BOLD, MONO = "DejaVu", "DejaVu-Bold", "DejaVu-Mono"


def _ensure_fonts() -> None:
    global _fonts_ready, BASE, BOLD, MONO
    if _fonts_ready:
        return
    try:
        pdfmetrics.registerFont(TTFont("DejaVu", str(FONT_DIR / "DejaVuSans.ttf")))
        pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(FONT_DIR / "DejaVuSans-Bold.ttf")))
        pdfmetrics.registerFont(TTFont("DejaVu-Mono", str(FONT_DIR / "DejaVuSansMono.ttf")))
    except Exception:  # pragma: no cover - fallback bila font tidak tersedia
        BASE, BOLD, MONO = "Helvetica", "Helvetica-Bold", "Courier"
    _fonts_ready = True


def _f(v: float) -> str:
    return f"{v:.4f}"


def _styles() -> dict[str, ParagraphStyle]:
    return {
        "title": ParagraphStyle("title", fontName=BOLD, fontSize=20, leading=24, textColor=NAVY, spaceAfter=2),
        "subtitle": ParagraphStyle("subtitle", fontName=BASE, fontSize=9, leading=12, textColor=colors.HexColor("#475569")),
        "h1": ParagraphStyle("h1", fontName=BOLD, fontSize=14, leading=18, textColor=ELECTRIC, spaceBefore=10, spaceAfter=4, keepWithNext=1),
        "h2": ParagraphStyle("h2", fontName=BOLD, fontSize=10.5, leading=14, textColor=NAVY, spaceBefore=8, spaceAfter=3, keepWithNext=1),
        "body": ParagraphStyle("body", fontName=BASE, fontSize=8.5, leading=12, textColor=colors.HexColor("#1E293B")),
        "formula": ParagraphStyle("formula", fontName=MONO, fontSize=8.5, leading=12, textColor=colors.HexColor("#0F172A"), leftIndent=6),
        "cell": ParagraphStyle("cell", fontName=BASE, fontSize=8, leading=10),
        "cellb": ParagraphStyle("cellb", fontName=BOLD, fontSize=8, leading=10),
        "warn": ParagraphStyle("warn", fontName=BASE, fontSize=8.5, leading=12, textColor=colors.HexColor("#B45309")),
    }


def _p(text: str, style: ParagraphStyle) -> Paragraph:
    return Paragraph(escape(str(text)), style)


def _matrix_tables(
    st: dict[str, ParagraphStyle],
    row_labels: list[str],
    col_labels: list[str],
    rows: list[list[Any]],
    first_header: str = "Alternatif",
    best_row: int | None = None,
    avail_width: float = 267 * mm,
) -> list:
    """Tabel matriks; kolom dipecah bila terlalu banyak. Nilai float diformat 4 desimal."""
    out = []
    n = len(col_labels)
    for start in range(0, n, MAX_COLS_PER_TABLE):
        cols = list(range(start, min(start + MAX_COLS_PER_TABLE, n)))
        data = [[_p(first_header, st["cellb"])] + [_p(col_labels[c], st["cellb"]) for c in cols]]
        for i, label in enumerate(row_labels):
            data.append([_p(label, st["cell"])] + [(_f(rows[i][c]) if isinstance(rows[i][c], float) else str(rows[i][c])) for c in cols])
        first_w = 55 * mm
        other_w = min(32 * mm, (avail_width - first_w) / max(len(cols), 1))
        table = Table(data, colWidths=[first_w] + [other_w] * len(cols), repeatRows=1, hAlign="LEFT")
        style = [
            ("FONTNAME", (1, 1), (-1, -1), MONO),
            ("FONTSIZE", (1, 1), (-1, -1), 8),
            ("BACKGROUND", (0, 0), (-1, 0), HEADER_BG),
            ("GRID", (0, 0), (-1, -1), 0.4, GRID),
            ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]
        if best_row is not None:
            style.append(("BACKGROUND", (0, best_row + 1), (-1, best_row + 1), BEST_BG))
        table.setStyle(TableStyle(style))
        out.extend([table, Spacer(1, 4)])
        if n > MAX_COLS_PER_TABLE and start + MAX_COLS_PER_TABLE < n:
            out.append(_p(f"(lanjutan kolom {start + 1}-{min(start + MAX_COLS_PER_TABLE, n)} dari {n})", st["subtitle"]))
    return out


def _vector_table(st, col_labels: list[str], named_rows: list[tuple[str, list[float]]], first_header="Parameter") -> list:
    return _matrix_tables(st, [r[0] for r in named_rows], col_labels, [r[1] for r in named_rows], first_header=first_header)


def build_pdf(result: dict[str, Any]) -> bytes:
    _ensure_fonts()
    st = _styles()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A4),
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"Laporan Entropy-TOPSIS - {result['dataset_name']}",
        author="Entropy-TOPSIS Calculator",
    )

    inp, ent, top = result["input"], result["entropy"], result["topsis"]
    alts = inp["alternatives"]
    crits = inp["criteria"]
    crit_labels = [c["name"] for c in crits]
    m, n = ent["m"], ent["n"]
    best = result["best_alternative"]
    story: list = []

    # ---- Cover
    story += [
        _p("Laporan Perhitungan Entropy-TOPSIS", st["title"]),
        _p(f"Dataset: {result['dataset_name']}", st["subtitle"]),
        _p(f"Dibuat: {datetime.now().strftime('%d-%m-%Y %H:%M')}  •  {m} alternatif  •  {n} kriteria", st["subtitle"]),
        Spacer(1, 6),
    ]
    story.append(_p("Ringkasan Hasil", st["h1"]))
    story.append(
        _p(
            f"Alternatif terbaik: {best['alternative']} dengan nilai preferensi Vi = {_f(best['preference'])} "
            f"(D+ = {_f(best['distance_positive'])}, D- = {_f(best['distance_negative'])}).",
            st["body"],
        )
    )
    story.append(Spacer(1, 4))
    rank_rows = [
        [f"#{r['rank']}", r["alternative"], _f(r["distance_positive"]), _f(r["distance_negative"]), _f(r["preference"])]
        for r in result["ranking"]
    ]
    rt = Table(
        [[_p(h, st["cellb"]) for h in ("Peringkat", "Alternatif", "D+", "D-", "Nilai Preferensi (Vi)")]]
        + [[rr[0], _p(rr[1], st["cell"]), rr[2], rr[3], rr[4]] for rr in rank_rows],
        colWidths=[28 * mm, 90 * mm, 40 * mm, 40 * mm, 55 * mm],
        repeatRows=1,
        hAlign="LEFT",
    )
    rt.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), HEADER_BG),
                ("BACKGROUND", (0, 1), (-1, 1), BEST_BG),
                ("GRID", (0, 0), (-1, -1), 0.4, GRID),
                ("FONTNAME", (0, 1), (0, -1), BOLD),
                ("FONTNAME", (2, 1), (-1, -1), MONO),
                ("FONTSIZE", (0, 1), (-1, -1), 8.5),
                ("ALIGN", (2, 1), (-1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story += [rt, Spacer(1, 6)]
    if result["warnings"]:
        for w in result["warnings"]:
            story.append(_p("⚠ " + w, st["warn"]))

    # ---- 1. Data input
    story.append(_p("1. Data Masukan", st["h1"]))
    types_row = [
        "Benefit (maks)" if c["type"] == "benefit" else "Cost (min)" for c in crits
    ]
    story.append(_p("Matriks keputusan awal (xij) beserta jenis kriteria.", st["body"]))
    story.append(Spacer(1, 3))
    story += _matrix_tables(
        st,
        ["Jenis kriteria"] + alts,
        crit_labels,
        [types_row] + [[float(v) for v in row] for row in inp["matrix"]],
        first_header="Alternatif / Kriteria",
    )

    # ---- 2. Entropy
    story.append(_p("2. Perhitungan Metode Entropy", st["h1"]))
    story.append(_p("Rumus yang digunakan", st["h2"]))
    for line in (
        "pij = xij / Σ xij",
        f"k = 1 / ln(m) = 1 / ln({m}) = {ent['k']:.6f}",
        "ej = -k × Σ (pij × ln pij)   (pij = 0 → kontribusi 0)",
        "dj = 1 - ej",
        "wj = dj / Σ dj",
    ):
        story.append(_p(line, st["formula"]))
    story.append(Spacer(1, 4))

    story.append(_p("2.1 Jumlah kolom Σ xij", st["h2"]))
    story += _vector_table(st, crit_labels, [("Σ xij", ent["column_sums"])])
    story.append(_p("2.2 Matriks proporsi (pij)", st["h2"]))
    story += _matrix_tables(st, alts, crit_labels, ent["proportion_matrix"])
    story.append(_p("2.3 Matriks pij × ln(pij)", st["h2"]))
    story += _matrix_tables(st, alts, crit_labels, ent["plogp_matrix"])
    story.append(_p("2.4 Entropy (ej), derajat diversifikasi (dj), dan bobot (wj)", st["h2"]))
    story += _vector_table(
        st,
        crit_labels,
        [("Entropy (ej)", ent["entropy"]), ("Diversifikasi (dj = 1 - ej)", ent["diversification"]), ("Bobot (wj)", ent["weights"])],
    )
    story.append(_p(f"Σ dj = {ent['diversification_sum']:.6f}   |   Σ wj = {ent['weights_sum']:.6f}", st["subtitle"]))

    # ---- 3. TOPSIS
    story.append(_p("3. Perhitungan Metode TOPSIS", st["h1"]))
    story.append(_p("Rumus yang digunakan", st["h2"]))
    for line in (
        "rij = xij / √(Σ xij²)",
        "yij = wj × rij",
        "A+ = max(yij) untuk Benefit, min(yij) untuk Cost;  A- = kebalikannya",
        "Di+ = √Σ (yij - A+j)²;   Di- = √Σ (yij - A-j)²",
        "Vi = Di- / (Di+ + Di-)",
    ):
        story.append(_p(line, st["formula"]))
    story.append(Spacer(1, 4))

    story.append(_p("3.1 Matriks ternormalisasi (rij)", st["h2"]))
    story += _matrix_tables(st, alts, crit_labels, top["normalized_matrix"])
    story.append(_p("3.2 Matriks ternormalisasi terbobot (yij)", st["h2"]))
    story += _matrix_tables(st, alts, crit_labels, top["weighted_matrix"])
    story.append(_p("3.3 Solusi ideal positif (A+) dan negatif (A-)", st["h2"]))
    story += _vector_table(st, crit_labels, [("A+ (ideal positif)", top["ideal_positive"]), ("A- (ideal negatif)", top["ideal_negative"])])
    story.append(_p("3.4 Jarak ke solusi ideal dan nilai preferensi", st["h2"]))
    story += _matrix_tables(
        st,
        alts,
        ["Di+", "Di-", "Vi"],
        [[top["distance_positive"][i], top["distance_negative"][i], top["preference"][i]] for i in range(m)],
        best_row=best["alternative_index"],
    )

    # ---- 4. Ranking
    story.append(_p("4. Peringkat Akhir", st["h1"]))
    story.append(_p("Alternatif diurutkan dari nilai preferensi Vi terbesar ke terkecil.", st["body"]))
    story.append(Spacer(1, 3))
    story.append(rt)

    # ---- Notes
    story.append(_p("Catatan Metodologis", st["h1"]))
    for note in result["notes"]:
        story.append(_p("• " + note, st["body"]))

    def _footer(canvas, doc_):
        canvas.saveState()
        canvas.setFont(BASE, 7.5)
        canvas.setFillColor(colors.HexColor("#64748B"))
        canvas.drawString(15 * mm, 8 * mm, "Entropy-TOPSIS Calculator")
        canvas.drawRightString(landscape(A4)[0] - 15 * mm, 8 * mm, f"Halaman {doc_.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()
