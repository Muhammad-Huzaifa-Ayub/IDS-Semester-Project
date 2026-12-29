"""
GameScope API request and response schemas.

This module defines validated data structures for:
- API status and health
- Project metadata
- Machine learning sales predictions
- RAG question answering and citations
"""

from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


class StrictBaseModel(BaseModel):
    """Base schema that rejects unexpected fields."""

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )


# ============================================================
# ROOT AND HEALTH RESPONSES
# ============================================================

class RootResponse(StrictBaseModel):
    """Response returned by the root endpoint."""

    project: str = "GameScope"
    status: Literal["running"] = "running"
    message: str
    api_version: str = "1.0.0"


class ComponentHealth(StrictBaseModel):
    """Health information for an individual backend component."""

    status: Literal[
        "available",
        "unavailable",
        "not_configured",
        "not_checked",
    ]

    message: str


class HealthResponse(StrictBaseModel):
    """Overall API and component health."""

    status: Literal["healthy", "degraded"]

    backend: ComponentHealth
    ml_model: ComponentHealth
    rag_vector_store: ComponentHealth
    groq_llm: ComponentHealth


# ============================================================
# PROJECT METADATA
# ============================================================

class MetadataResponse(StrictBaseModel):
    """Public information about the GameScope ML model."""

    project: str
    model_type: str
    target: str
    target_unit: str
    feature_names: list[str]
    preprocessing: dict[str, str]


# ============================================================
# MACHINE LEARNING REQUEST AND RESPONSE
# ============================================================

class PredictionRequest(StrictBaseModel):
    """
    Input features for the pre-release game sales prediction model.

    All five fields are optional because the trained preprocessing
    pipeline supports missing values.

    At least one meaningful input must be provided.
    """

    platform: str | None = Field(
        default=None,
        max_length=100,
        description="Game platform, for example PS4 or Wii.",
        examples=["PS4"],
    )

    genre: str | None = Field(
        default=None,
        max_length=100,
        description="Video game genre.",
        examples=["Action"],
    )

    year_of_release: float | None = Field(
        default=None,
        ge=1970,
        le=2035,
        allow_inf_nan=False,
        description="Game release year.",
        examples=[2015],
    )

    publisher: str | None = Field(
        default=None,
        max_length=200,
        description="Game publisher.",
        examples=["Electronic Arts"],
    )

    developer: str | None = Field(
        default=None,
        max_length=200,
        description="Game developer.",
        examples=["Ubisoft"],
    )

    @field_validator(
        "platform",
        "genre",
        "publisher",
        "developer",
        mode="before",
    )
    @classmethod
    def normalize_text_fields(cls, value):
        """Convert blank text fields into None."""

        if value is None:
            return None

        if isinstance(value, str):
            cleaned = value.strip()

            return cleaned if cleaned else None

        return value

    @model_validator(mode="after")
    def validate_at_least_one_feature(self):
        """Reject requests that contain no usable input features."""

        values = [
            self.platform,
            self.genre,
            self.year_of_release,
            self.publisher,
            self.developer,
        ]

        if all(value is None for value in values):
            raise ValueError(
                "At least one prediction feature must be provided."
            )

        return self


class PredictionResponse(StrictBaseModel):
    """Response containing the estimated global game sales."""

    predicted_global_sales_millions: float = Field(
        ge=0,
        description="Estimated global sales in millions.",
    )

    unit: str = "millions"

    model_type: str

    input_features: PredictionRequest


# ============================================================
# RAG REQUEST AND RESPONSE
# ============================================================

class AskRequest(StrictBaseModel):
    """Input request for the GameScope RAG assistant."""

    question: str = Field(
        min_length=1,
        max_length=2000,
        description="Question about video game market intelligence.",
        examples=[
            "Which video game genre had the highest global sales?"
        ],
    )

    retrieval_k: int = Field(
        default=5,
        ge=1,
        le=20,
        description="Maximum number of documents to retrieve.",
    )

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        """Ensure that the submitted question is not blank."""

        cleaned = value.strip()

        if not cleaned:
            raise ValueError("Question cannot be empty.")

        return cleaned


class SourceCitation(StrictBaseModel):
    """A supporting evidence source attached to an answer."""

    citation_id: str
    source_id: str
    source_file: str
    source_reference: str
    excerpt: str


class AskResponse(StrictBaseModel):
    """Structured answer with its supporting evidence and answer method."""

    question: str

    answer: str

    sources: list[SourceCitation]

    retrieved_documents: int = Field(
        ge=0,
    )

    citation_ids: list[str]

    model: str | None = None

    answer_method: Literal[
    "rag",
    "analytics",
    "assistant",
    "conversation",
    "out_of_scope",
    "clarification",
] = "rag"
