
"""
GameScope FastAPI application.

Endpoints:
    GET  /               API welcome and status
    GET  /api/health     Component health
    GET  /api/metadata   ML model metadata
    POST /api/predict    Video game global sales prediction
    POST /api/ask        RAG-powered market intelligence
    GET  /docs            Interactive Swagger documentation
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .schemas import (
    AskRequest,
    AskResponse,
    HealthResponse,
    MetadataResponse,
    PredictionRequest,
    PredictionResponse,
    RootResponse,
)

from .services import (
    GameScopeServices,
    ServiceExecutionError,
    ServiceUnavailableError,
    UpstreamServiceError,
)
from .prediction import router as prediction_router
from .dataset import router as dataset_router
from .analytics import router as analytics_router


# ============================================================
# PROJECT CONFIGURATION
# ============================================================

# main.py is located in GameScope/api/.
# parents[2] resolves to the project root.
PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Load the existing project-root environment file.
# Never print or expose its contents.
ENV_FILE = PROJECT_ROOT / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=False)


def get_allowed_origins() -> list[str]:
    """
    Read allowed frontend origins from the environment.

    Defaults support common local React development ports.
    """

    configured_origins = os.getenv(
        "GAMESCOPE_CORS_ORIGINS",
        (
            "http://localhost:5173,"
            "http://127.0.0.1:5173,"
            "http://localhost:3000,"
            "http://127.0.0.1:3000"
        ),
    )

    origins = [
        origin.strip().rstrip("/")
        for origin in configured_origins.split(",")
        if origin.strip()
    ]

    return origins


# ============================================================
# LOGGING CONFIGURATION
# ============================================================

log_level = os.getenv(
    "GAMESCOPE_LOG_LEVEL",
    "INFO",
).upper()

if log_level not in {
    "DEBUG",
    "INFO",
    "WARNING",
    "ERROR",
    "CRITICAL",
}:
    log_level = "INFO"


logging.basicConfig(
    level=getattr(logging, log_level),
    format=(
        "%(asctime)s | %(levelname)s | "
        "%(name)s | %(message)s"
    ),
)

logger = logging.getLogger("gamescope.api")


# ============================================================
# APPLICATION LIFESPAN
# ============================================================

@asynccontextmanager
async def lifespan(
    application: FastAPI,
) -> AsyncIterator[None]:
    """
    Initialize reusable ML and RAG services at application startup.

    The service manager initializes ML and RAG independently.
    A failure in one component does not prevent the API from starting.
    """

    logger.info("Starting GameScope API.")

    services = GameScopeServices()
    services.initialize()

    application.state.services = services

    health = services.get_health()

    logger.info(
        "GameScope initialization complete. Component health: %s",
        health.model_dump_json(),
    )

    yield

    logger.info("Shutting down GameScope API.")

    # Existing services do not require an explicit close operation.
    # Do not rebuild or delete the persistent FAISS index here.


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="GameScope API",
    description=(
        "Video Game Market Intelligence API. "
        "Provides machine-learning sales predictions and "
        "domain-specific retrieval-augmented question answering."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)
# Register dashboard analytics endpoints.
app.include_router(analytics_router)
app.include_router(prediction_router)
app.include_router(dataset_router)


# ============================================================
# CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=[
        "GET",
        "POST",
        "OPTIONS",
    ],
    allow_headers=[
        "Content-Type",
        "Authorization",
    ],
)


# ============================================================
# SERVICE DEPENDENCY
# ============================================================

def get_services(request: Request) -> GameScopeServices:
    """
    Retrieve the shared service manager from application state.
    """

    services = getattr(
        request.app.state,
        "services",
        None,
    )

    if services is None:
        from fastapi import HTTPException

        raise HTTPException(
            status_code=503,
            detail="GameScope services are not initialized.",
        )

    return services


# ============================================================
# CENTRALIZED ERROR HANDLERS
# ============================================================

@app.exception_handler(ServiceUnavailableError)
async def service_unavailable_handler(
    request: Request,
    exc: ServiceUnavailableError,
) -> JSONResponse:
    """Handle unavailable local or external components."""

    logger.warning(
        "Service unavailable for %s %s: %s",
        request.method,
        request.url.path,
        str(exc),
    )

    return JSONResponse(
        status_code=503,
        content={
            "detail": str(exc),
        },
    )


@app.exception_handler(UpstreamServiceError)
async def upstream_error_handler(
    request: Request,
    exc: UpstreamServiceError,
) -> JSONResponse:
    """Handle external provider failures."""

    logger.warning(
        "Upstream provider failure for %s %s.",
        request.method,
        request.url.path,
    )

    return JSONResponse(
        status_code=502,
        content={
            "detail": str(exc),
        },
    )


@app.exception_handler(ServiceExecutionError)
async def service_execution_handler(
    request: Request,
    exc: ServiceExecutionError,
) -> JSONResponse:
    """Handle controlled internal service failures."""

    logger.error(
        "Service execution failure for %s %s.",
        request.method,
        request.url.path,
    )

    return JSONResponse(
        status_code=500,
        content={
            "detail": str(exc),
        },
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """
    Handle unexpected application errors.

    Internal exception details are logged, not returned to clients.
    """

    logger.exception(
        "Unhandled API exception for %s %s.",
        request.method,
        request.url.path,
    )

    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected server error occurred.",
        },
    )


# ============================================================
# ROOT ENDPOINT
# ============================================================

@app.get(
    "/",
    response_model=RootResponse,
    tags=["General"],
    summary="API welcome and status",
)
def root() -> RootResponse:
    """Return the API welcome message."""

    return RootResponse(
        message="GameScope Video Game Market Intelligence API is running."
    )


# ============================================================
# HEALTH ENDPOINT
# ============================================================

@app.get(
    "/api/health",
    response_model=HealthResponse,
    tags=["System"],
    summary="Check backend component health",
)
def health(
    services: GameScopeServices = Depends(get_services),
) -> HealthResponse:
    """
    Return the availability of the backend, ML model,
    FAISS database, and Groq configuration.
    """

    return services.get_health()


# ============================================================
# METADATA ENDPOINT
# ============================================================

@app.get(
    "/api/metadata",
    response_model=MetadataResponse,
    tags=["System"],
    summary="Retrieve ML model metadata",
)
def metadata(
    services: GameScopeServices = Depends(get_services),
) -> MetadataResponse:
    """Return public model information and expected features."""

    return services.get_metadata()


# ============================================================
# MACHINE LEARNING PREDICTION ENDPOINT
# ============================================================

@app.post(
    "/api/predict",
    response_model=PredictionResponse,
    tags=["Machine Learning"],
    summary="Predict estimated global game sales",
)
def predict(
    request: PredictionRequest,
    services: GameScopeServices = Depends(get_services),
) -> PredictionResponse:
    """
    Predict global video game sales using the trained Random Forest.

    Input features:
        platform
        genre
        year_of_release
        publisher
        developer

    The endpoint does not accept regional sales or
    post-release critic/user scores.
    """

    logger.info(
        "Received ML prediction request."
    )

    result = services.predict(request)

    logger.info(
        "ML prediction completed successfully."
    )

    return result


# ============================================================
# RAG QUESTION-ANSWERING ENDPOINT
# ============================================================

@app.post(
    "/api/ask",
    response_model=AskResponse,
    response_model_exclude={
        "sources",
        "retrieved_documents",
        "citation_ids",
        "model",
        "answer_method",
    },
    tags=["RAG Assistant"],
    summary="Ask a video game market intelligence question",
)

def ask(
    request: AskRequest,
    services: GameScopeServices = Depends(get_services),
) -> AskResponse:
    """
    Answer a natural-language question using GameScope's
    existing FAISS knowledge base and Groq language model.

    Returns:
        A grounded answer, source citations, and retrieved document count.
    """

    logger.info(
        "Received RAG question with retrieval_k=%s.",
        request.retrieval_k,
    )

    result = services.ask(request)

    logger.info(
        "RAG answer generated successfully with %s sources.",
        len(result.sources),
    )

    return result


# ============================================================
# DEVELOPMENT ENTRY POINT
# ============================================================

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "GameScope.api.main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
    )
