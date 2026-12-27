"""Regression tests for deterministic dataset-ranking answers."""

from GameScope.api.schemas import AskRequest
from GameScope.api.services import GameScopeServices


def test_publisher_market_performance_uses_full_dataset():
    """Publisher ranking must come from all cleaned CSV records, not RAG samples."""

    services = GameScopeServices()

    result = services.ask(
        AskRequest(
            question="Which publishers have the strongest market performance?"
        )
    )

    assert result.answer_method == "analytics"
    assert result.model is None
    assert result.retrieved_documents == 0
    assert result.citation_ids == ["S1"]
    assert result.sources[0].source_file == (
        "data/processed/cleaned_games.csv"
    )

    assert "Nintendo" in result.answer
    assert "1,788.81 million" in result.answer
    assert "Electronic Arts" in result.answer
    assert "1,116.96 million" in result.answer
    assert "Activision" in result.answer
    assert "731.16 million" in result.answer
    assert "Square Enix" not in result.answer


def test_genre_ranking_uses_dataset_aggregate():
    """Genre ranking should use exact totals produced by analytics."""

    services = GameScopeServices()

    result = services.ask(
        AskRequest(
            question="Which video game genre has the highest global sales?"
        )
    )

    assert result.answer_method == "analytics"
    assert "**Action**" in result.answer
    assert "1,745.27 million" in result.answer


def test_platform_ranking_uses_dataset_aggregate():
    """Platform ranking should use exact totals produced by analytics."""

    services = GameScopeServices()

    result = services.ask(
        AskRequest(
            question="Which gaming platform has the highest global sales?"
        )
    )

    assert result.answer_method == "analytics"
    assert "**PS2**" in result.answer
    assert "1,255.64 million" in result.answer


def test_explanatory_question_remains_on_rag_path():
    """Non-ranking questions must continue using the existing RAG workflow."""

    assert (
        GameScopeServices._detect_dataset_ranking(
            "How do publisher strategies affect regional sales?"
        )
        is None
    )
