
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# --------------------------------------------------
# 1. Update the API endpoint test
# --------------------------------------------------

api_path = ROOT / "GameScope/tests/test_api.py"
api = api_path.read_text(encoding="utf-8")

api = api.replace(
    "at 1745.27 million [S1].",
    "at 1745.27 million."
)

old_api = '''    assert body["answer"]
    assert body["retrieved_documents"] == 1
    assert body["citation_ids"] == ["S1"]
    assert body["sources"][0]["source_file"] == (
        "reports/tables/genre_sales.csv"
    )
'''

new_api = '''    assert body["answer"]
    assert body["question"] == (
        "Which video game genre had the highest global sales?"
    )
    assert set(body.keys()) == {"question", "answer"}
    assert "[S1]" not in body["answer"]
    assert "source_file" not in body
'''

if old_api not in api:
    raise RuntimeError("API test block not found. No changes saved.")

api_path.write_text(api.replace(old_api, new_api), encoding="utf-8")


# --------------------------------------------------
# 2. Update deterministic ranking test
# --------------------------------------------------

ranking_path = ROOT / "GameScope/tests/test_deterministic_rankings.py"
ranking = ranking_path.read_text(encoding="utf-8")

old_ranking = '''    assert result.citation_ids == ["S1"]
    assert result.sources[0].source_file == (
        "data/processed/cleaned_games.csv"
    )
'''

new_ranking = '''    assert result.citation_ids == []
    assert result.sources == []
    assert result.retrieved_documents == 0
'''

if old_ranking not in ranking:
    raise RuntimeError("Ranking test block not found. No changes saved.")

ranking_path.write_text(
    ranking.replace(old_ranking, new_ranking),
    encoding="utf-8"
)


# --------------------------------------------------
# 3. Create additional public API regression tests
# --------------------------------------------------

new_test = '''from GameScope.api.main import app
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
'''

test_path = ROOT / "GameScope/tests/test_public_contract.py"

if test_path.exists():
    raise RuntimeError("New test file already exists. Stopping safely.")

test_path.write_text(new_test, encoding="utf-8")

print("SUCCESS: Updated API tests.")
print("SUCCESS: Updated deterministic ranking test.")
print("SUCCESS: Created test_public_contract.py.")
