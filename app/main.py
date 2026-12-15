"""Entry point FastAPI: `uvicorn app.main:app --reload`."""
from __future__ import annotations

import logging
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.errors import AuthError, CalculationError
from app.routes.questionnaires import private_router as questionnaire_router
from app.routes.questionnaires import public_router as public_questionnaire_router
from app.routes.auth import router as auth_router
from app.routes.calculation import router as calculation_router
from app.schemas.calculation import HealthResponse

VERSION = "1.0.0"
logger = logging.getLogger("entropy_topsis")


def _validation_message(exc: RequestValidationError) -> tuple[str, list[dict]]:
    items = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err.get("loc", []) if p != "body")
        items.append({"field": loc, "message": err.get("msg", "tidak valid"), "type": err.get("type", "")})
    first = items[0] if items else {"field": "", "message": "tidak valid"}
    where = f" pada '{first['field']}'" if first["field"] else ""
    return f"Format data permintaan tidak valid{where}: {first['message']}", items


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Entropy-TOPSIS Calculator API",
        description="REST API kalkulator Entropy-TOPSIS: validasi data, pembobotan Entropy, perankingan TOPSIS, serta ekspor PDF/Excel.",
        version=VERSION,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition"],
    )

    @app.exception_handler(CalculationError)
    async def _calc_error(_: Request, exc: CalculationError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=exc.to_dict())

    @app.exception_handler(AuthError)
    async def _auth_error(_: Request, exc: AuthError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.message, "details": {}}},
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        message, items = _validation_message(exc)
        return JSONResponse(
            status_code=422,
            content={"error": {"code": "VALIDATION_ERROR", "message": message, "details": {"errors": items}}},
        )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Kesalahan tak terduga")
        return JSONResponse(
            status_code=500,
            content={"error": {"code": "INTERNAL_ERROR", "message": "Terjadi kesalahan pada server. Silakan coba lagi.", "details": {}}},
        )

    @app.get("/api/health", response_model=HealthResponse, tags=["Sistem"], summary="Pemeriksaan status backend")
    def health() -> dict:
        return {"status": "ok", "service": "entropy-topsis-calculator", "version": VERSION}

    app.include_router(calculation_router)
    app.include_router(auth_router)
    app.include_router(questionnaire_router)
    app.include_router(public_questionnaire_router)
    _mount_frontend(app)
    return app


def _mount_frontend(app: FastAPI) -> None:
    """Jika build frontend ada (frontend/dist), sajikan dari server yang sama → cukup satu proses."""
    default = Path(__file__).resolve().parents[1] / "frontend" / "dist"
    dist = Path(os.getenv("FRONTEND_DIST", str(default)))
    index = dist / "index.html"
    if not index.is_file():
        return
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            return JSONResponse(status_code=404, content={"error": {"code": "NOT_FOUND", "message": "Endpoint tidak ditemukan.", "details": {}}})
        target = (dist / path).resolve()
        if path and target.is_file() and dist.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(index)


app = create_app()
