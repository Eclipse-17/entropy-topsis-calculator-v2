# Jalankan Cepat (satu perintah)

Butuh: Python 3.10+. Tidak perlu Node.js (frontend sudah di-build di `frontend/dist`).

    cd backend
    python -m venv .venv
    source .venv/bin/activate          # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python -m uvicorn app.main:app --port 8000

Buka http://localhost:8000  → aplikasi lengkap (web + API). Dokumentasi API: http://localhost:8000/docs

Mode pengembangan terpisah (opsional, untuk mengubah frontend): lihat README.md.
