# Entropy-TOPSIS Calculator

Kalkulator Entropy-TOPSIS umum: pengguna memasukkan alternatif, kriteria, jenis kriteria (Benefit/Cost), dan matriks keputusan sendiri.
Backend FastAPI menghitung seluruh tahapan; frontend React (desain Stitch) menampilkannya.

```
backend/   FastAPI + NumPy + Pandas + Pydantic (+ ReportLab, OpenPyXL)
frontend/  React + Vite + Tailwind (port dari HTML Stitch, desain dipertahankan)
```

## Menjalankan backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # sesuaikan CORS_ORIGINS bila perlu
python -m uvicorn app.main:app --reload --port 8000
```
Swagger UI: http://localhost:8000/docs · Health: `GET /api/health`

## Menjalankan frontend
```bash
cd frontend
npm install
cp .env.example .env.local        # VITE_API_BASE_URL=http://localhost:8000
npm run dev                       # http://localhost:5173
```
Alamat backend hanya dibaca dari `VITE_API_BASE_URL` (file `src/services/api.js`). Untuk produksi: `VITE_API_BASE_URL=https://api-anda npm run build`.
Backend produksi: isi `CORS_ORIGINS` dengan domain frontend. `vercel.json` sudah menyertakan rewrite SPA.

## Endpoint
| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | status backend |
| POST | `/api/v1/calculate` | validasi + Entropy + TOPSIS, seluruh tahapan dalam JSON |
| POST | `/api/v1/export/pdf` | laporan PDF (semua tahapan + ranking) |
| POST | `/api/v1/export/excel` | Excel 5 sheet (Ringkasan, Data Input, Entropy, TOPSIS, Ranking) |
| POST | `/api/v1/import` | baca CSV/XLSX → data formulir |
| POST | `/api/v1/import-url` | ambil pratinjau CSV/Google Sheets publik dan ubah menjadi matriks |

Contoh body `/calculate`:
```json
{"dataset_name":"Contoh","alternatives":["A1","A2","A3"],
 "criteria":[{"name":"C1","type":"benefit"},{"name":"C2","type":"cost"},{"name":"C3","type":"benefit"}],
 "matrix":[[7,9,9],[8,7,8],[9,6,7]]}
```
Galat selalu berformat `{"error":{"code","message","details"}}` (HTTP 422); `details.cells` menandai sel bermasalah.
Format impor: baris 1 = nama kriteria; baris 2 (opsional) diawali `Jenis`/`Tipe` berisi Benefit/Cost; baris berikutnya = nama alternatif + nilai.

## Pengujian
```bash
cd backend && pytest -q        # 68 pengujian
```
Mencakup: 3×3 vs perhitungan manual, kasus 2×2 yang dihitung tangan, Benefit/Cost, nilai nol, input kosong, negatif, kolom nol,
bobot tidak dapat dinormalisasi, penyebut Vi nol, pembanding independen berbasis `math` murni, API, CORS, ekspor, impor.

## Asumsi metodologis (mohon dikonfirmasi)
1. **Entropy memakai nilai mentah** tanpa transformasi Cost/Benefit; jenis kriteria hanya dipakai di TOPSIS (A⁺/A⁻), sesuai dokumen.
2. TOPSIS menormalisasi `xij` asli (norma Euclidean kolom), bukan `pij`.
3. Nilai **0 diperbolehkan** (0·ln0 = 0); negatif ditolak; kolom semua nol ditolak. (Mockup Stitch menyebut "> 0": diubah mengikuti dokumen.)
4. m = 1 ditolak. Σdj ≤ 1e-12 → `WEIGHTS_NOT_NORMALIZABLE`. Galat pembulatan ej di luar [0,1] sebesar ≤ 1e-9 dipotong ke [0,1].
5. Vi sama (toleransi float) → peringkat seri (1,2,2,4).
