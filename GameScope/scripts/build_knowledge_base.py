"""Build the GameScope RAG knowledge base and persist a local FAISS index."""
from __future__ import annotations

import hashlib
import json
import shutil
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

try:  # Supports both `python GameScope/scripts/...` and package imports.
    from .rag_config import (
        CHUNK_OVERLAP,
        CHUNK_SIZE,
        DOCUMENT_BATCH_SIZE,
        EMBEDDING_MODEL_NAME,
        FAISS_INDEX_NAME,
        INDEX_SCHEMA_VERSION,
        REPORTS_DIR,
        REQUIRED_SOURCE_FILES,
        VECTORSTORE_DIR,
        GAMESCOPE_DIR,
        create_embeddings,
    )
except ImportError:
    from rag_config import (
        CHUNK_OVERLAP,
        CHUNK_SIZE,
        DOCUMENT_BATCH_SIZE,
        EMBEDDING_MODEL_NAME,
        FAISS_INDEX_NAME,
        INDEX_SCHEMA_VERSION,
        REPORTS_DIR,
        REQUIRED_SOURCE_FILES,
        VECTORSTORE_DIR,
        GAMESCOPE_DIR,
        create_embeddings,
    )

TEMP_VECTORSTORE_DIR = GAMESCOPE_DIR / ".vectorstore_build_tmp"
BACKUP_VECTORSTORE_DIR = GAMESCOPE_DIR / ".vectorstore_previous"

GAME_COLUMNS = [
    "Name", "Platform", "Year_of_Release", "Genre", "Publisher",
    "NA_Sales", "EU_Sales", "JP_Sales", "Other_Sales", "Global_Sales",
    "Critic_Score", "Critic_Count", "User_Score", "User_Count",
    "Developer", "Rating",
]
SALES_COLUMNS = {"NA_Sales", "EU_Sales", "JP_Sales", "Other_Sales", "Global_Sales"}


def _verify(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(f"[FAIL] {message}")
    print(f"[PASS] {message}")


def _relative_source(path: Path) -> str:
    return path.resolve().relative_to(GAMESCOPE_DIR.resolve()).as_posix()


def _is_missing(value: Any) -> bool:
    if value is None:
        return True
    try:
        result = pd.isna(value)
        return bool(result)
    except (TypeError, ValueError):
        return False


def _display_value(value: Any, field: str | None = None) -> str:
    if _is_missing(value):
        return "Not recorded in the source dataset"
    result = str(value).strip()
    if not result:
        return "Not recorded in the source dataset"
    if field in SALES_COLUMNS:
        return f"{result} million"
    return result


def _stable_id(source_reference: str, content: str) -> str:
    digest = hashlib.sha256(
        f"{source_reference}\n{content}".encode("utf-8")
    ).hexdigest()
    return digest[:32]


def _base_metadata(
    source_file: str,
    source_reference: str,
    source_type: str,
    title: str,
) -> dict[str, Any]:
    return {
        "source_file": source_file,
        "source_reference": source_reference,
        "source_type": source_type,
        "title": title,
    }


def _finalize_document(content: str, metadata: dict[str, Any]) -> Document:
    doc_id = _stable_id(metadata["source_reference"], content)
    final_metadata = dict(metadata)
    final_metadata["source_id"] = doc_id
    final_metadata["doc_id"] = doc_id
    return Document(page_content=content, metadata=final_metadata)


def validate_source_files() -> list[Path]:
    """Return all required files or raise one error listing missing inputs."""
    missing = [path for path in REQUIRED_SOURCE_FILES if not path.is_file()]
    if missing:
        lines = "\n".join(f" - {path}" for path in missing)
        raise FileNotFoundError(
            "Required GameScope knowledge sources are missing:\n"
            f"{lines}\nComplete Steps 1-4 or restore the missing reports first."
        )
    return list(REQUIRED_SOURCE_FILES)


def load_game_record_documents(path: Path) -> list[Document]:
    """Convert each cleaned CSV row into one platform-specific Document."""
    frame = pd.read_csv(path, low_memory=False)
    missing_columns = [column for column in GAME_COLUMNS if column not in frame.columns]
    _verify(not missing_columns, "Cleaned dataset contains all expected game fields")

    source_file = _relative_source(path)
    documents: list[Document] = []

    # CSV physical line 1 is the header; the first game record is line 2.
    for csv_line_number, (_, row) in enumerate(frame.iterrows(), start=2):
        parts = [
            "GameScope cleaned video game sales dataset.",
            "This document represents exactly one game-platform observation.",
            "Sales measurements are expressed in millions.",
        ]
        for column in GAME_COLUMNS:
            value = _display_value(row[column], column)
            parts.append(f"{column}: {value}")

        content = "\n".join(parts)
        source_reference = f"{source_file}#row={csv_line_number}"
        metadata = _base_metadata(
            source_file=source_file,
            source_reference=source_reference,
            source_type="game_record",
            title=_display_value(row["Name"], "Name"),
        )
        metadata.update(
            {
                "game_title": _display_value(row["Name"], "Name"),
                "platform": _display_value(row["Platform"], "Platform"),
                "record_number": int(csv_line_number - 1),
                "csv_line_number": int(csv_line_number),
                "sales_unit": "millions",
            }
        )
        documents.append(_finalize_document(content, metadata))

    _verify(len(documents) == len(frame), "Every cleaned game-platform row became one document")
    return documents


def load_analytical_table_documents(path: Path) -> list[Document]:
    """Convert each aggregate CSV row into an individually traceable Document."""
    frame = pd.read_csv(path, low_memory=False)
    source_file = _relative_source(path)
    table_name = path.stem
    documents: list[Document] = []

    for csv_line_number, (_, row) in enumerate(frame.iterrows(), start=2):
        fields = [
            f"Analytical table: {path.name}",
            f"Table purpose: GameScope {table_name.replace('_', ' ')} analysis.",
            "Sales measurements are expressed in millions where the column represents sales.",
        ]
        for column in frame.columns:
            value = _display_value(row[column], column)
            fields.append(f"{column}: {value}")

        content = "\n".join(fields)
        source_reference = f"{source_file}#row={csv_line_number}"
        metadata = _base_metadata(
            source_file=source_file,
            source_reference=source_reference,
            source_type="aggregate_table",
            title=f"{table_name} row {csv_line_number - 1}",
        )
        metadata.update(
            {
                "table_name": path.name,
                "table_row_number": int(csv_line_number - 1),
                "csv_line_number": int(csv_line_number),
                "sales_unit": "millions where applicable",
            }
        )
        documents.append(_finalize_document(content, metadata))

    return documents


def load_report_documents(path: Path) -> list[Document]:
    """Load JSON/Markdown reports and split into referenceable chunks."""
    source_file = _relative_source(path)
    if path.suffix.lower() == ".json":
        parsed = json.loads(path.read_text(encoding="utf-8"))
        text = json.dumps(parsed, ensure_ascii=False, indent=2)
    elif path.suffix.lower() in {".md", ".markdown"}:
        text = path.read_text(encoding="utf-8")
    else:
        raise ValueError(f"Unsupported report format: {path}")

    if not text.strip():
        raise ValueError(f"Report is empty: {path}")

    base = Document(
        page_content=text,
        metadata=_base_metadata(
            source_file=source_file,
            source_reference=source_file,
            source_type="report",
            title=path.name,
        ),
    )

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        add_start_index=True,
        separators=["\n## ", "\n### ", "\n\n", "\n", ". ", " ", ""],
    )
    chunks = splitter.split_documents([base])
    documents: list[Document] = []

    for chunk_number, chunk in enumerate(chunks, start=1):
        metadata = dict(chunk.metadata)
        metadata["source_reference"] = f"{source_file}#chunk={chunk_number}"
        metadata["chunk_number"] = int(chunk_number)
        metadata["start_index"] = int(metadata.get("start_index", 0))
        documents.append(_finalize_document(chunk.page_content, metadata))

    return documents


def build_documents() -> tuple[list[Document], dict[str, int], list[str]]:
    """Load all configured sources and return documents plus per-file counts."""
    sources = validate_source_files()
    all_documents: list[Document] = []
    counts: Counter[str] = Counter()

    for path in sources:
        suffix = path.suffix.lower()
        if path.name == "cleaned_games.csv":
            new_docs = load_game_record_documents(path)
        elif suffix == ".csv":
            new_docs = load_analytical_table_documents(path)
        else:
            new_docs = load_report_documents(path)

        all_documents.extend(new_docs)
        counts[_relative_source(path)] = len(new_docs)
        print(f"[INFO] Loaded {len(new_docs):,} documents from {_relative_source(path)}")

    ids = [doc.metadata["doc_id"] for doc in all_documents]
    _verify(bool(all_documents), "Knowledge documents were created")
    _verify(len(ids) == len(set(ids)), "All document IDs are unique and stable")
    _verify(
        all("source_file" in doc.metadata and "source_reference" in doc.metadata
            and "source_id" in doc.metadata for doc in all_documents),
        "Every document retains source metadata and a stable source ID",
    )
    return all_documents, dict(counts), [_relative_source(path) for path in sources]


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False),
        encoding="utf-8",
    )


def build_knowledge_base() -> dict[str, Any]:
    """Create FAISS in batches, verify reload, and replace the prior index."""
    from langchain_community.vectorstores import FAISS

    print("\n" + "=" * 66)
    print("GAMESCOPE — BUILDING DOMAIN KNOWLEDGE BASE")
    print("=" * 66)

    documents, source_counts, source_files = build_documents()
    embeddings = create_embeddings()

    if TEMP_VECTORSTORE_DIR.exists():
        shutil.rmtree(TEMP_VECTORSTORE_DIR)
    TEMP_VECTORSTORE_DIR.mkdir(parents=True, exist_ok=True)

    vector_store = None
    for start in range(0, len(documents), DOCUMENT_BATCH_SIZE):
        batch = documents[start:start + DOCUMENT_BATCH_SIZE]
        batch_ids = [doc.metadata["doc_id"] for doc in batch]
        batch_number = (start // DOCUMENT_BATCH_SIZE) + 1
        batch_total = (len(documents) + DOCUMENT_BATCH_SIZE - 1) // DOCUMENT_BATCH_SIZE
        print(
            f"[INFO] Embedding batch {batch_number}/{batch_total} "
            f"({len(batch):,} documents)..."
        )

        if vector_store is None:
            vector_store = FAISS.from_documents(
                documents=batch,
                embedding=embeddings,
                ids=batch_ids,
            )
        else:
            vector_store.add_documents(documents=batch, ids=batch_ids)

    _verify(vector_store is not None, "FAISS index was initialized and embeddings were generated")
    _verify(vector_store.index.ntotal == len(documents), "FAISS index contains every knowledge document")

    metadata = {
        "application": "GameScope",
        "index_schema_version": INDEX_SCHEMA_VERSION,
        "index_name": FAISS_INDEX_NAME,
        "embedding_model": EMBEDDING_MODEL_NAME,
        "embedding_device": "cpu",
        "documents_total": int(len(documents)),
        "sources_total": int(len(source_files)),
        "source_files": source_files,
        "documents_per_source": source_counts,
        "chunk_size": CHUNK_SIZE,
        "chunk_overlap": CHUNK_OVERLAP,
        "document_batch_size": DOCUMENT_BATCH_SIZE,
        "sales_unit_note": "Sales values are represented in millions where applicable.",
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "builder": "GameScope/scripts/build_knowledge_base.py",
    }

    vector_store.save_local(str(TEMP_VECTORSTORE_DIR), index_name=FAISS_INDEX_NAME)
    _write_json(TEMP_VECTORSTORE_DIR / "index_metadata.json", metadata)

    # Verify the persisted files by loading the temporary index before replacing
    # the previous one. The pickle is generated by this project itself.
    reloaded = FAISS.load_local(
        str(TEMP_VECTORSTORE_DIR),
        embeddings,
        index_name=FAISS_INDEX_NAME,
        allow_dangerous_deserialization=True,
    )
    _verify(
        reloaded.index.ntotal == len(documents),
        "Saved FAISS index can be reloaded with the expected document count",
    )
    probe = reloaded.similarity_search("video game global sales", k=3)
    _verify(bool(probe), "Reloaded FAISS index returns documents for a retrieval probe")
    _verify(
        all(doc.metadata.get("source_reference") for doc in probe),
        "Reloaded FAISS results retain source references",
    )

    # Replace the existing index only after the new index has passed verification.
    if BACKUP_VECTORSTORE_DIR.exists():
        shutil.rmtree(BACKUP_VECTORSTORE_DIR)
    if VECTORSTORE_DIR.exists():
        VECTORSTORE_DIR.rename(BACKUP_VECTORSTORE_DIR)
    try:
        TEMP_VECTORSTORE_DIR.rename(VECTORSTORE_DIR)
    except Exception:
        if BACKUP_VECTORSTORE_DIR.exists() and not VECTORSTORE_DIR.exists():
            BACKUP_VECTORSTORE_DIR.rename(VECTORSTORE_DIR)
        raise
    else:
        if BACKUP_VECTORSTORE_DIR.exists():
            shutil.rmtree(BACKUP_VECTORSTORE_DIR)

    build_report = {
        **metadata,
        "build_status": "success",
        "faiss_index_vectors": int(len(documents)),
        "index_directory": str(VECTORSTORE_DIR),
    }
    _write_json(REPORTS_DIR / "rag_build_results.json", build_report)

    print("\n[PASS] FAISS knowledge base built and saved successfully.")
    print(f"[INFO] Documents indexed: {len(documents):,}")
    print(f"[INFO] Index directory: {VECTORSTORE_DIR}")
    return build_report


def main() -> int:
    try:
        build_knowledge_base()
        return 0
    except Exception as exc:
        print("\n[FAIL] Knowledge-base build failed.", file=sys.stderr)
        print(f"Reason: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
