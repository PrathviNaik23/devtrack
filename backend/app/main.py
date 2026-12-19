import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.router import api_router
from app.core.config import settings
from app.core.exceptions import AppError
from app.db.init_db import init_db

logger = logging.getLogger("devtrack")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Tables are created automatically for local development. In production use migrations.
    if settings.AUTO_CREATE_TABLES and settings.ENVIRONMENT != "test":
        init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "DevTrack is an engineering project and issue tracking API. "
        "Authenticate with `POST /api/auth/login`, then use the **Authorize** button with the returned JWT. "
        "All records are scoped to the signed-in user's organization."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    openapi_tags=[
        {"name": "Authentication", "description": "Register, sign in and inspect the current session."},
        {"name": "Users", "description": "Current user profile."},
        {"name": "Projects", "description": "Project portfolio, progress and team assignment."},
        {"name": "Issues", "description": "Bugs, features, improvements and technical debt with search and filters."},
        {"name": "Sprints", "description": "Sprint planning, execution, completion and issue membership."},
        {"name": "Team", "description": "Organization members, roles and workload."},
        {"name": "Activity", "description": "Chronological audit trail of workspace events."},
        {"name": "Analytics", "description": "Aggregated metrics calculated from live records."},
    ],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    body = {"detail": exc.message, "error_code": exc.error_code}
    if exc.details is not None:
        body["details"] = exc.details
    return JSONResponse(status_code=exc.status_code, content=body)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    errors = []
    for error in exc.errors():
        location = ".".join(str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path"))
        message = error.get("msg", "Invalid value")
        if message.startswith("Value error, "):
            message = message[len("Value error, "):]
        errors.append({"field": location or "request", "message": message})
    summary = "; ".join(f"{item['field']}: {item['message']}" for item in errors[:3])
    return JSONResponse(
        status_code=422,
        content={
            "detail": f"Validation failed: {summary}" if summary else "Validation failed.",
            "error_code": "validation_error",
            "errors": errors,
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": str(exc.detail), "error_code": "http_error"},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred.", "error_code": "internal_error"},
    )


@app.get("/", tags=["Health"], summary="API information")
def root() -> dict:
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "status": "ok",
        "docs": "/docs",
        "health": f"{settings.API_PREFIX}/health",
    }


@app.get(f"{settings.API_PREFIX}/health", tags=["Health"], summary="Health check")
def health() -> dict:
    return {"status": "ok"}


app.include_router(api_router, prefix=settings.API_PREFIX)
