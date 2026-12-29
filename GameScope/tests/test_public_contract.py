from GameScope.api.main import app
from GameScope.api.schemas import AskRequest
from GameScope.api.services import GameScopeServices


def test_ask_endpoint_excludes_internal_metadata():
    route = next(
        route for route in app.routes
        if getattr(route, "path", None) == "/api/ask"
        and "POST" in getattr(route, "methods", set())
    )

    excluded = route.response_model_exclude

    assert isinstance(excluded, (set, frozenset))
    assert {
        "sources",
        "retrieved_documents",
        "citation_ids",
        "model",
        "answer_method",
    }.issubset(excluded)


def test_public_answer_contains_no_internal_citations():
    request = AskRequest(
        question="Which publishers have the strongest market performance?"
    )

    result = GameScopeServices._build_public_answer(
        request,
        "Nintendo leads the publisher ranking.",
        "analytics",
    )

    assert result.answer == "Nintendo leads the publisher ranking."
    assert result.sources == []
    assert result.retrieved_documents == 0
    assert result.citation_ids == []
    assert result.model is None
    assert result.answer_method == "analytics"


def test_public_answer_preserves_the_original_question():
    request = AskRequest(question="What genre leads global sales?")

    result = GameScopeServices._build_public_answer(
        request,
        "Action leads global sales.",
        "analytics",
    )

    assert result.question == request.question
    assert result.answer
