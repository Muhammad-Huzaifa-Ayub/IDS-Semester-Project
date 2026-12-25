"""Shared configuration for the GameScope RAG implementation."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# This file lives in GameScope/scripts/. Resolve paths from its location,
# not from the terminal's current working directory.
GAMESCOPE_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = GAMESCOPE_DIR.parent
SCRIPTS_DIR = GAMESCOPE_DIR / "scripts"
DATA_DIR = GAMESCOPE_DIR / "data"
PROCESSED_DIR = DATA_DIR / "processed"
REPORTS_DIR = GAMESCOPE_DIR / "reports"
TABLES_DIR = REPORTS_DIR / "tables"
VECTORSTORE_DIR = GAMESCOPE_DIR / "vectorstore"

# Load secrets from the project root. Never print the key.
ENV_FILE = PROJECT_ROOT / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=False)

# Embedding configuration. Model files use Hugging Face's standard cache.
EMBEDDING_MODEL_NAME = os.getenv(
    "GAMESCOPE_EMBEDDING_MODEL",
    "sentence-transformers/all-MiniLM-L6-v2",
)
EMBEDDING_DEVICE = "cpu"
EMBEDDING_BATCH_SIZE = int(os.getenv("GAMESCOPE_EMBEDDING_BATCH_SIZE", "64"))
HF_CACHE_DIR = Path.home() / ".cache" / "huggingface"

# Document splitting and vector index configuration.
CHUNK_SIZE = int(os.getenv("GAMESCOPE_CHUNK_SIZE", "800"))
CHUNK_OVERLAP = int(os.getenv("GAMESCOPE_CHUNK_OVERLAP", "120"))
DOCUMENT_BATCH_SIZE = int(os.getenv("GAMESCOPE_DOCUMENT_BATCH_SIZE", "64"))
FAISS_INDEX_NAME = "index"
INDEX_SCHEMA_VERSION = 1

# Generation configuration.
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()
GROQ_TEMPERATURE = float(os.getenv("GROQ_TEMPERATURE", "0.1"))
GROQ_MAX_TOKENS = int(os.getenv("GROQ_MAX_TOKENS", "900"))
GROQ_TIMEOUT_SECONDS = float(os.getenv("GROQ_TIMEOUT_SECONDS", "60"))
DEFAULT_RETRIEVAL_K = int(os.getenv("GAMESCOPE_RETRIEVAL_K", "5"))
MAX_CONTEXT_CHARACTERS = int(os.getenv("GAMESCOPE_MAX_CONTEXT_CHARACTERS", "18000"))

# Every source below is expected from the completed GameScope Steps 1-4.
REQUIRED_SOURCE_FILES = [
    PROCESSED_DIR / "cleaned_games.csv",
    PROCESSED_DIR / "cleaning_report.json",
    TABLES_DIR / "annual_sales.csv",
    TABLES_DIR / "correlation_matrix.csv",
    TABLES_DIR / "genre_sales.csv",
    TABLES_DIR / "platform_sales.csv",
    TABLES_DIR / "publisher_sales.csv",
    TABLES_DIR / "regional_sales.csv",
    TABLES_DIR / "top_games.csv",
    REPORTS_DIR / "eda_summary.json",
    REPORTS_DIR / "eda_findings.md",
    REPORTS_DIR / "ml_metrics.json",
    REPORTS_DIR / "ml_findings.md",
]


def create_embeddings():
    """Create the local CPU embedding model used for indexing and search."""
    from langchain_huggingface import HuggingFaceEmbeddings

    HF_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    return HuggingFaceEmbeddings(
        model_name=EMBEDDING_MODEL_NAME,
        model_kwargs={"device": EMBEDDING_DEVICE},
        encode_kwargs={
            "normalize_embeddings": True,
            "batch_size": EMBEDDING_BATCH_SIZE,
        },
        cache_folder=str(HF_CACHE_DIR),
    )
