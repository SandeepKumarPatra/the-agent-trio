from __future__ import annotations

import json
import logging
from collections.abc import Generator
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from google.genai import errors

from backend.agents import run_event_planner
from backend.presets import get_fallback_stream
from backend.schemas import EventRequest

ROOT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"

load_dotenv(ROOT_DIR / ".env")
load_dotenv()

logger = logging.getLogger(__name__)

app = FastAPI(
    title="The Agent Trio - AI Event Planner",
    version="1.0.0",
    description="Multi-agent AI event planner with deterministic validation, Devil's Advocate critique loop, and SSE streaming.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _format_sse(payload: dict[str, Any]) -> str:
    return f"event: {payload['event']}\ndata: {json.dumps(payload)}\n\n"


def _is_fallback_error(exc: Exception) -> bool:
    """Return True for API rate-limit, quota, transient, network, or key errors."""
    if isinstance(exc, (errors.APIError, ValueError, TimeoutError, ConnectionError, OSError)):
        return True
    msg = str(exc).lower()
    fallback_tokens = (
        "429",
        "rate limit",
        "rate_limit",
        "resource_exhausted",
        "quota",
        "api key",
        "api_key",
        "missing key",
        "unauthorized",
        "permission",
        "transient",
        "unavailable",
        "timeout",
        "timed out",
        "connection",
        "500",
        "502",
        "503",
        "504",
        "408",
        "401",
        "403",
    )
    return any(token in msg for token in fallback_tokens)


def _stream_event_plan(req: EventRequest) -> Generator[str, None, None]:
    final_yielded = False
    try:
        for payload in run_event_planner(req):
            if payload.get("event") == "final_plan":
                final_yielded = True
            yield _format_sse(payload)
    except Exception as exc:
        if not final_yielded and _is_fallback_error(exc):
            logger.warning("Gemini API unavailable (%s); streaming cached preset fallback.", exc)
            for payload in get_fallback_stream(req, reason=str(exc)):
                yield _format_sse(payload)
            return
        raise


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/plan")
def create_event_plan(req: EventRequest) -> StreamingResponse:
    return StreamingResponse(
        _stream_event_plan(req),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str) -> Any:
    """Serve built frontend static files and SPA fallback; fail gracefully if not yet built."""
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")

    index_file = FRONTEND_DIST / "index.html"
    if not FRONTEND_DIST.is_dir() or not index_file.is_file():
        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "message": "Frontend build not found at frontend/dist. Use /api/health or POST /api/plan, or build frontend/.",
            },
        )

    if full_path:
        dist_root = FRONTEND_DIST.resolve()
        candidate = (FRONTEND_DIST / full_path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(candidate)

    return FileResponse(index_file)
