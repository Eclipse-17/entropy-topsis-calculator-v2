# Entropy-TOPSIS Calculator

Aplikasi kalkulator Entropy-TOPSIS: frontend React dan API FastAPI berjalan bersama dalam satu server.

## Struktur

```text
app/          API, validasi, dan layanan perhitungan
frontend/     Sumber aplikasi React dan hasil build untuk disajikan oleh API
tests/        Pengujian backend
main.py       Entry point untuk menjalankan seluruh aplikasi
requirements.txt
```

## Jalankan aplikasi

Pasang dependensi Python satu kali:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Build frontend satu kali (atau ulangi setelah mengubah frontend):

```powershell
cd frontend
npm ci
npm run build
cd ..
```

Setelah itu jalankan seluruh aplikasi dari root dengan satu perintah:

```powershell
python main.py
```

Buka http://localhost:8000. Halaman web, API, dan dokumentasi API (`/docs`) dilayani oleh proses yang sama. Port dan host dapat diatur dengan environment variable `PORT` dan `HOST`.

## Akun pengguna

Halaman login menyediakan pendaftaran akun dengan nama, email, dan kata sandi minimal 8 karakter. Kata sandi disimpan sebagai hash PBKDF2; sesi menggunakan cookie `HttpOnly`. Di komputer lokal, setiap akun disimpan sebagai file JSON terpisah di `.data/users/` (folder ini tidak masuk Git).

Kuesioner dan respons juga disimpan sebagai file JSON privat yang terpisah. Di komputer lokal, data kuesioner berada di `.data/questionnaires/`.

Untuk penyimpanan persisten di Vercel tanpa SQL:

1. Buat **private Vercel Blob store** dari tab **Storage** proyek Vercel dan hubungkan ke proyek.
2. Tambahkan environment variable `AUTH_SECRET` berisi nilai acak minimal 32 karakter. Contoh untuk membuatnya:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
3. Deploy ulang. Aplikasi otomatis memakai Blob dan menyimpan akun, definisi kuesioner, serta setiap respons sebagai JSON privat. Jangan gunakan public Blob store untuk data pengguna.
4. Di pengaturan proyek Vercel, pastikan **Root Directory** adalah root repository (`.`), bukan `frontend`. Root memiliki `main.py` (FastAPI) yang menangani halaman web sekaligus semua endpoint `/api/*`; menjadikan frontend sebagai root akan mengirim request POST ke static hosting dan menghasilkan HTTP 405.

Saat pengembangan lokal, `AUTH_STORAGE_BACKEND=auto` menggunakan file JSON lokal kecuali Blob telah dihubungkan. API perhitungan juga meminta sesi login yang valid.

## Pengembangan frontend

Untuk mengubah frontend, jalankan Vite dalam mode development secara terpisah:

```powershell
cd frontend
npm ci
npm run dev
```

Mode ini hanya untuk pengembangan. Jalankan backend dari root dengan `python main.py` bila perlu mengakses API.

## Endpoint API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | Status layanan |
| POST | `/api/auth/register` | Membuat akun baru |
| POST | `/api/auth/login` | Masuk dan membuat sesi |
| POST | `/api/auth/logout` | Mengakhiri sesi |
| GET | `/api/questionnaires` | Daftar kuesioner milik pengguna saat ini |
| POST | `/api/questionnaires` | Membuat kuesioner |
| GET | `/api/questionnaires/{id}` | Membaca detail kuesioner milik pengguna saat ini |
| PUT | `/api/questionnaires/{id}` | Mengedit kuesioner milik pengguna saat ini |
| GET | `/api/questionnaires/{id}/input-matrix` | Membaca respons sebagai matriks (pemilik; minimal 2 respons) |
| GET | `/api/public/questionnaires/{id}` | Membaca formulir kuesioner publik |
| POST | `/api/public/questionnaires/{id}/responses` | Mengirim jawaban tanpa akun |
| POST | `/api/v1/calculate` | Menghitung Entropy dan TOPSIS |
| POST | `/api/v1/export/pdf` | Mengekspor laporan PDF |
| POST | `/api/v1/export/excel` | Mengekspor hasil ke Excel |
| POST | `/api/v1/import` | Membaca CSV/XLSX |
| POST | `/api/v1/import-url` | Mengimpor CSV/Google Sheets publik |

Tautan publik berbentuk `/survey/{id}`. Kuesioner harus memiliki tepat satu pertanyaan teks yang ditandai sebagai nama alternatif dan minimal satu pertanyaan angka/pilihan yang dicentang sebagai kriteria. Pertanyaan tambahan yang tidak menjadi kriteria tetap disimpan bersama respons, tetapi tidak masuk ke matriks perhitungan. Setiap kiriman menjadi satu alternatif, termasuk jika beberapa responden memakai nama laptop yang sama. Setelah ada respons, judul dan isi pertanyaan masih dapat diedit, tetapi jenis jawaban, peran, serta susunan pertanyaan dikunci agar jawaban lama tetap cocok. Membuka Input Data dari daftar kuesioner memuat matriks dan langsung menjalankan Entropy-TOPSIS. Ukuran matriks mengikuti `MAX_ALTERNATIVES` (default 200) dan jumlah kriteria mengikuti `MAX_CRITERIA` (default 50); batas ini dapat diatur melalui environment variable.

## Pengujian

```powershell
pytest -q
```
