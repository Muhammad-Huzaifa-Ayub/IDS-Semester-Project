
"""
GameScope FastAPI automated tests.

Tests:
- Real application lifespan and service initialization.
- Root, health and metadata endpoints.
- Machine learning prediction endpoint.
- RAG question-answering endpoint.
- Input validation.
- Service error handling.
- CORS configuration.
- Swagger and OpenAPI documentation.
"""

import pytest
from fastapi.testclient import TestClient

from GameScope.api.main import app, get_services

from GameScope.api.schemas import (
    AskResponse,
    ComponentHealth,
    HealthResponse,
    MetadataResponse,
    PredictionResponse,
    SourceCitation,
)

from GameScope.api.services import (
    ServiceExecutionError,
    ServiceUnavailableError,
    UpstreamServiceError,
)


class FakeServices:
    """Controlled service implementation for endpoint testing."""

    def get_health(self):
        return HealthResponse(
            status="healthy",
            backend=ComponentHealth(
                status="available",
                message="Backend running.",
            ),
            ml_model=ComponentHealth(
                status="available",
                message="Model loaded.",
            ),
            rag_vector_store=ComponentHealth(
                status="available",
                message="Vector database loaded.",
            ),
            groq_llm=ComponentHealth(
                status="not_checked",
                message="Configuration available.",
            ),
        )

    def get_metadata(self):
        return MetadataResponse(
            project="GameScope",
            model_type="RandomForestRegressor",
            target="Global_Sales",
            target_unit="millions",
            feature_names=[
                "Platform",
                "Genre",
                "Year_of_Release",
                "Publisher",
                "Developer",
            ],
            preprocessing={
                "numeric": "Median imputation",
                "categorical": "Unknown imputation and one-hot encoding",
            },
        )

    def predict(self, request):
        return PredictionResponse(
            predicted_global_sales_millions=0.672,
            model_type="RandomForestRegressor",
            input_features=request,
        )

    def ask(self, request):
        source = SourceCitation(
            citation_id="S1",
            source_id="test-source-001",
            source_file="reports/tables/genre_sales.csv",
            source_reference="reports/tables/genre_sales.csv#row=2",
            excerpt="Genre: Action; total global sales: 1745.27 million.",
        )

        return AskResponse(
            question=request.question,
            answer=(
                "Action had the highest global sales, "
                "at 1745.27 million."
            ),
            sources=[source],
            retrieved_documents=1,
            citation_ids=["S1"],
            model="test-model",
        )


@pytest.fixture(scope="module")
def api_client():
    """
    Start the real application lifespan.

    The ML model and FAISS index are initialized by the actual
    application. Endpoint behavior is then isolated with FakeServices.
    """

    fake_services = FakeServices()

    app.dependency_overrides[get_services] = (
        lambda: fake_services
    )

    with TestClient(
        app,
        raise_server_exceptions=False,
    ) as client:
        yield client, fake_services

    app.dependency_overrides.clear()


# ============================================================
# APPLICATION STARTUP
# ============================================================

def test_real_application_initializes_services(api_client):
    """Verify that the real application lifespan initializes ML and RAG."""

    real_services = app.state.services

    assert real_services.ml_model is not None
    assert real_services.rag_ready is True
    assert real_services.rag_document_count == 17429


# ============================================================
# ROOT, HEALTH AND METADATA
# ============================================================

def test_root_endpoint(api_client):
    client, _ = api_client

    response = client.get("/")

    assert response.status_code == 200

    body = response.json()

    assert body["project"] == "GameScope"
    assert body["status"] == "running"


def test_health_endpoint(api_client):
    client, _ = api_client

    response = client.get("/api/health")

    assert response.status_code == 200

    body = response.json()

    assert body["status"] == "healthy"
    assert body["backend"]["status"] == "available"
    assert body["ml_model"]["status"] == "available"
    assert body["rag_vector_store"]["status"] == "available"


def test_metadata_endpoint(api_client):
    client, _ = api_client

    response = client.get("/api/metadata")

    assert response.status_code == 200

    body = response.json()

    assert body["project"] == "GameScope"
    assert body["model_type"] == "RandomForestRegressor"

    assert body["feature_names"] == [
        "Platform",
        "Genre",
        "Year_of_Release",
        "Publisher",
        "Developer",
    ]


# ============================================================
# MACHINE LEARNING ENDPOINT
# ============================================================

def test_prediction_endpoint(api_client):
    client, _ = api_client

    payload = {
        "platform": "PS4",
        "genre": "Action",
        "year_of_release": 2015,
        "publisher": "Electronic Arts",
        "developer": "Ubisoft",
    }

    response = client.post(
        "/api/predict",
        json=payload,
    )

    assert response.status_code == 200

    body = response.json()

    assert body["predicted_global_sales_millions"] == 0.672
    assert body["unit"] == "millions"
    assert body["model_type"] == "RandomForestRegressor"


def test_prediction_accepts_missing_optional_features(api_client):
    client, _ = api_client

    response = client.post(
        "/api/predict",
        json={
            "platform": "PS4",
        },
    )

    assert response.status_code == 200


def test_prediction_rejects_empty_features(api_client):
    client, _ = api_client

    response = client.post(
        "/api/predict",
        json={},
    )

    assert response.status_code == 422


def test_prediction_rejects_post_release_features(api_client):
    client, _ = api_client

    response = client.post(
        "/api/predict",
        json={
            "platform": "PS4",
            "critic_score": 90,
            "user_score": 8.5,
        },
    )

    assert response.status_code == 422


# ============================================================
# RAG QUESTION-ANSWERING ENDPOINT
# ============================================================

def test_ask_endpoint(api_client):
    client, _ = api_client

    response = client.post(
        "/api/ask",
        json={
            "question": (
                "Which video game genre had the highest global sales?"
            ),
            "retrieval_k": 5,
        },
    )

    assert response.status_code == 200

    body = response.json()

    assert body["answer"]
    assert body["question"] == (
        "Which video game genre had the highest global sales?"
    )
    assert set(body.keys()) == {"question", "answer"}
    assert "[S1]" not in body["answer"]
    assert "source_file" not in body


def test_ask_rejects_blank_question(api_client):
    client, _ = api_client

    response = client.post(
        "/api/ask",
        json={
            "question": "   ",
        },
    )

    assert response.status_code == 422


def test_ask_rejects_invalid_retrieval_count(api_client):
    client, _ = api_client

    response = client.post(
        "/api/ask",
        json={
            "question": "Test question",
            "retrieval_k": 100,
        },
    )

    assert response.status_code == 422


# ============================================================
# SERVICE ERROR HANDLING
# ============================================================

def test_unavailable_service_returns_503(
    api_client,
    monkeypatch,
):
    client, services = api_client

    def unavailable(request):
        raise ServiceUnavailableError(
            "Test service unavailable."
        )

    monkeypatch.setattr(
        services,
        "ask",
        unavailable,
    )

    response = client.post(
        "/api/ask",
        json={"question": "Test question"},
    )

    assert response.status_code == 503
    assert response.json()["detail"] == (
        "Test service unavailable."
    )


def test_upstream_failure_returns_502(
    api_client,
    monkeypatch,
):
    client, services = api_client

    def upstream_failure(request):
        raise UpstreamServiceError(
            "Test provider failure."
        )

    monkeypatch.setattr(
        services,
        "ask",
        upstream_failure,
    )

    response = client.post(
        "/api/ask",
        json={"question": "Test question"},
    )

    assert response.status_code == 502


def test_service_execution_failure_returns_500(
    api_client,
    monkeypatch,
):
    client, services = api_client

    def execution_failure(request):
        raise ServiceExecutionError(
            "Test internal service failure."
        )

    monkeypatch.setattr(
        services,
        "predict",
        execution_failure,
    )

    response = client.post(
        "/api/predict",
        json={"platform": "PS4"},
    )

    assert response.status_code == 500


def test_unexpected_errors_are_sanitized(
    api_client,
    monkeypatch,
):
    client, services = api_client

    def unexpected_failure():
        raise RuntimeError(
            "Private internal error information."
        )

    monkeypatch.setattr(
        services,
        "get_metadata",
        unexpected_failure,
    )

    response = client.get("/api/metadata")

    assert response.status_code == 500

    body = response.json()

    assert body["detail"] == (
        "An unexpected server error occurred."
    )

    assert "Private internal error information." not in str(body)


# ============================================================
# CORS CONFIGURATION
# ============================================================

def test_frontend_cors_preflight(api_client):
    client, _ = api_client

    response = client.options(
        "/api/predict",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200

    assert response.headers.get(
        "access-control-allow-origin"
    ) == "http://localhost:5173"


# ============================================================
# DOCUMENTATION
# ============================================================

def test_swagger_documentation(api_client):
    client, _ = api_client

    response = client.get("/docs")

    assert response.status_code == 200
    assert "swagger-ui" in response.text.lower()


def test_openapi_contains_required_endpoints(api_client):
    client, _ = api_client

    response = client.get("/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    expected_paths = {
        "/",
        "/api/health",
        "/api/metadata",
        "/api/predict",
        "/api/ask",
    }

    assert expected_paths.issubset(set(paths))
