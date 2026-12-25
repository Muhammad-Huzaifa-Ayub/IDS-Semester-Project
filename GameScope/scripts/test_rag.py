"""Automated GameScope RAG verification (local retrieval and optional live LLM)."""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    from .rag_config import GROQ_API_KEY, REPORTS_DIR, REQUIRED_SOURCE_FILES, VECTORSTORE_DIR
    from .rag_pipeline import answer_question, load_vector_store, retrieve_documents
except ImportError:
    from rag_config import GROQ_API_KEY, REPORTS_DIR, REQUIRED_SOURCE_FILES, VECTORSTORE_DIR
    from rag_pipeline import answer_question, load_vector_store, retrieve_documents

RESULTS_PATH = REPORTS_DIR / "rag_test_results.json"

TEST_CASES = [
    {
        "question": "Which video game has the highest global sales in this dataset?",
        "expected_sources": ["top_games.csv"],
    },
    {
        "question": "Which genre has the highest total sales?",
        "expected_sources": ["genre_sales.csv"],
    },
    {
        "question": "Which platform performs strongly in global sales?",
        "expected_sources": ["platform_sales.csv"],
    },
    {
        "question": "Which region has the highest sales?",
        "expected_sources": ["regional_sales.csv"],
    },
    {
        "question": "What is the relationship between critic scores and global sales according to the EDA results?",
        "expected_sources": ["correlation_matrix.csv", "eda_summary.json", "eda_findings.md"],
    },
    {
        "question": "What are the limitations of the Random Forest sales prediction model?",
        "expected_sources": ["ml_findings.md"],
    },
    {
        "question": "What does a positive R2 score indicate in the model evaluation?",
        "expected_sources": ["ml_findings.md", "ml_metrics.json"],
    },
]


class TestRunner:
    def __init__(self) -> None:
        self.checks: list[dict[str, Any]] = []

    def check(self, name: str, passed: bool, details: str = "") -> None:
        status = "PASS" if passed else "FAIL"
        self.checks.append(
            {
                "name": name,
                "status": status,
                "details": details,
            }
        )
        prefix = "[PASS]" if passed else "[FAIL]"
        suffix = f" — {details}" if details else ""
        print(f"{prefix} {name}{suffix}")

    @property
    def failures(self) -> int:
        return sum(item["status"] == "FAIL" for item in self.checks)


def _write_results(payload: dict[str, Any]) -> None:
    RESULTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_PATH.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def run_tests(skip_llm: bool = False) -> int:
    runner = TestRunner()
    local_queries: list[dict[str, Any]] = []
    live_results: list[dict[str, Any]] = []
    metadata: dict[str, Any] = {}

    print("\n" + "=" * 66)
    print("GAMESCOPE — RAG AUTOMATED VERIFICATION")
    print("=" * 66)

    # 1. Verify all expected source files.
    missing = [str(path) for path in REQUIRED_SOURCE_FILES if not path.is_file()]
    runner.check(
        "All required Step 1-4 knowledge sources exist",
        not missing,
        "All 13 source files found" if not missing else "Missing: " + ", ".join(missing),
    )

    # 2. Verify built FAISS files and metadata.
    required_index_files = [
        VECTORSTORE_DIR / "index.faiss",
        VECTORSTORE_DIR / "index.pkl",
        VECTORSTORE_DIR / "index_metadata.json",
    ]
    missing_index = [str(path) for path in required_index_files if not path.is_file()]
    runner.check(
        "FAISS index, document store and metadata are saved",
        not missing_index,
        "All three index files found" if not missing_index else "Missing: " + ", ".join(missing_index),
    )

    if missing or missing_index:
        result = {
            "project": "GameScope",
            "test_suite": "RAG verification",
            "created_at_utc": datetime.now(timezone.utc).isoformat(),
            "llm_mode": "skipped" if skip_llm else "enabled",
            "status": "failed",
            "checks": runner.checks,
            "local_queries": local_queries,
            "live_llm_tests": live_results,
        }
        _write_results(result)
        return 1

    # 3. Read and validate index metadata.
    try:
        metadata = json.loads((VECTORSTORE_DIR / "index_metadata.json").read_text(encoding="utf-8"))
        metadata_ok = (
            metadata.get("application") == "GameScope"
            and int(metadata.get("documents_total", 0)) > 0
            and int(metadata.get("sources_total", 0)) == len(REQUIRED_SOURCE_FILES)
            and len(metadata.get("source_files", [])) == len(REQUIRED_SOURCE_FILES)
        )
        runner.check(
            "Index metadata records document counts and all source files",
            metadata_ok,
            f"{metadata.get('documents_total', 0):,} documents from {metadata.get('sources_total', 0)} sources",
        )
        runner.check(
            "Knowledge documents and chunking were completed during index build",
            int(metadata.get("documents_total", 0)) > 0
            and int(metadata.get("chunk_size", 0)) > 0
            and int(metadata.get("chunk_overlap", -1)) >= 0,
            f"chunk_size={metadata.get('chunk_size')}, chunk_overlap={metadata.get('chunk_overlap')}",
        )
        source_counts = metadata.get("documents_per_source", {})
        runner.check(
            "Every source file contributed at least one searchable document",
            len(source_counts) == len(REQUIRED_SOURCE_FILES)
            and all(int(count) > 0 for count in source_counts.values()),
        )
    except Exception as exc:
        runner.check("Index metadata is readable and valid", False, str(exc))

    # 4. Reload FAISS from disk. This exercises query embedding generation too.
    try:
        store = load_vector_store(force_reload=True)
        index_count = int(store.index.ntotal)
        expected_count = int(metadata.get("documents_total", -1))
        runner.check(
            "Saved FAISS index reloads with the expected vector count",
            index_count == expected_count and index_count > 0,
            f"loaded={index_count:,}, metadata={expected_count:,}",
        )
    except Exception as exc:
        runner.check("Saved FAISS index reloads", False, str(exc))
        store = None

    # 5. Test local semantic retrieval for domain-specific intents.
    if store is not None:
        for case in TEST_CASES:
            question = case["question"]
            try:
                documents = retrieve_documents(question, k=5)
                references_valid = bool(documents) and all(
                    doc.metadata.get("source_reference")
                    and doc.metadata.get("source_file")
                    and doc.metadata.get("source_id")
                    for doc in documents
                )
                found_files = [str(doc.metadata.get("source_file", "")) for doc in documents]
                expected_found = any(
                    expected in source_file
                    for expected in case["expected_sources"]
                    for source_file in found_files
                )
                runner.check(
                    f"Retrieval returns documents for: {question}",
                    bool(documents),
                    f"{len(documents)} documents retrieved",
                )
                runner.check(
                    f"Retrieved source metadata is valid for: {question}",
                    references_valid,
                )
                runner.check(
                    f"Relevant aggregate/report source is prioritized for: {question}",
                    expected_found,
                    "Found: " + ", ".join(sorted(set(found_files))) if found_files else "No sources",
                )
                local_queries.append(
                    {
                        "question": question,
                        "retrieved_documents": len(documents),
                        "source_files": sorted(set(found_files)),
                        "expected_sources": case["expected_sources"],
                        "expected_source_found": expected_found,
                        "source_metadata_valid": references_valid,
                    }
                )
            except Exception as exc:
                runner.check(f"Local retrieval test: {question}", False, str(exc))
                local_queries.append({"question": question, "error": str(exc)})

    # 6. Optional live generation; never attempt it in --skip-llm mode.
    if skip_llm:
        runner.check("Live Groq generation intentionally skipped", True, "--skip-llm selected")
    elif not GROQ_API_KEY:
        runner.check(
            "Groq API key is configured for live LLM tests",
            False,
            "Set GROQ_API_KEY in the project-root .env file, then rerun without --skip-llm.",
        )
    else:
        for case in TEST_CASES:
            question = case["question"]
            try:
                response = answer_question(question, k=5)
                sources = response.get("sources", [])
                cited = set(re.findall(r"\[(S\d+)\]", response.get("answer", "")))
                allowed = {source.get("citation_id") for source in sources}
                citation_mapping_valid = bool(sources) and cited.issubset(allowed) and bool(cited)
                structured = (
                    response.get("question") == question
                    and isinstance(response.get("answer"), str)
                    and isinstance(sources, list)
                    and isinstance(response.get("retrieved_documents"), int)
                    and response.get("retrieved_documents", 0) >= len(sources) > 0
                )
                # Each returned source must correspond to a retrieved document;
                # some documents can be omitted if the context character limit is reached.
                runner.check(
                    f"Live answer generated: {question}",
                    bool(response.get("answer")),
                )
                runner.check(
                    f"Live answer has structured output: {question}",
                    structured,
                )
                runner.check(
                    f"Live citations map only to retrieved sources: {question}",
                    citation_mapping_valid,
                    f"citations={sorted(cited)}, available={sorted(allowed)}",
                )
                live_results.append(
                    {
                        "question": question,
                        "answer": response.get("answer"),
                        "retrieved_documents": response.get("retrieved_documents"),
                        "sources": sources,
                        "citations_valid": citation_mapping_valid,
                    }
                )
            except Exception as exc:
                runner.check(f"Live LLM test: {question}", False, str(exc))
                live_results.append({"question": question, "error": str(exc)})

    status = "success" if runner.failures == 0 else "failed"
    result = {
        "project": "GameScope",
        "test_suite": "RAG verification",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "status": status,
        "llm_mode": "skipped" if skip_llm else "enabled",
        "embedding_model": metadata.get("embedding_model"),
        "indexed_documents": metadata.get("documents_total"),
        "checks_passed": len(runner.checks) - runner.failures,
        "checks_failed": runner.failures,
        "checks": runner.checks,
        "local_queries": local_queries,
        "live_llm_tests": live_results,
    }
    _write_results(result)

    print("\n" + "=" * 66)
    print(f"RAG TESTS: {status.upper()}")
    print(f"Checks passed: {result['checks_passed']}")
    print(f"Checks failed: {result['checks_failed']}")
    print(f"Results saved: {RESULTS_PATH}")
    print("=" * 66)

    return 0 if runner.failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify the GameScope RAG implementation.")
    parser.add_argument(
        "--skip-llm",
        action="store_true",
        help="Run local source, index and retrieval tests without calling Groq.",
    )
    args = parser.parse_args()
    return run_tests(skip_llm=args.skip_llm)


if __name__ == "__main__":
    raise SystemExit(main())
