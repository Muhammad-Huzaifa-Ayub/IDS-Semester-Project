"""Automated tests for the GameScope Dataset Explorer API."""

import pytest
from fastapi.testclient import TestClient

from GameScope.api.main import app


@pytest.fixture(scope="module")
def client():
    """Start the actual GameScope application."""

    with TestClient(
        app,
        raise_server_exceptions=False,
    ) as test_client:
        yield test_client


def test_dataset_filter_options(client):
    """Filter choices must match the cleaned dataset."""

    response = client.get("/api/dataset/options")

    assert response.status_code == 200

    data = response.json()

    assert data["total_records"] == 16717
    assert len(data["platforms"]) == 31
    assert len(data["genres"]) == 12
    assert len(data["publishers"]) == 580

    assert "PS4" in data["platforms"]
    assert "Action" in data["genres"]
    assert "Electronic Arts" in data["publishers"]
    assert data["years"] == sorted(data["years"])


def test_default_dataset_page(client):
    """Default results should be paginated and sorted by sales."""

    response = client.get("/api/dataset/games")

    assert response.status_code == 200

    data = response.json()

    assert len(data["items"]) == 25
    assert data["page"] == 1
    assert data["page_size"] == 25
    assert data["total_items"] == 16717
    assert data["total_pages"] == 669

    assert data["sort_by"] == "global_sales"
    assert data["sort_order"] == "desc"

    assert data["items"][0]["name"] == "Wii Sports"
    assert data["items"][0]["global_sales_millions"] == 82.53


def test_dataset_records_include_expected_fields(client):
    """Each game record must expose the expected dataset columns."""

    response = client.get(
        "/api/dataset/games",
        params={"page_size": 1},
    )

    assert response.status_code == 200

    game = response.json()["items"][0]

    expected_fields = {
        "record_id",
        "name",
        "platform",
        "year_of_release",
        "genre",
        "publisher",
        "na_sales_millions",
        "eu_sales_millions",
        "jp_sales_millions",
        "other_sales_millions",
        "global_sales_millions",
        "critic_score",
        "critic_count",
        "user_score",
        "user_count",
        "developer",
        "rating",
    }

    assert set(game.keys()) == expected_fields


def test_title_search_is_partial_and_case_insensitive(client):
    """Searching game titles should support partial, mixed-case text."""

    response = client.get(
        "/api/dataset/games",
        params={
            "q": "wIi SpOrTs",
            "page_size": 100,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_items"] >= 1

    for game in data["items"]:
        assert "wii sports" in game["name"].casefold()


def test_combined_category_and_year_filters(client):
    """Multiple filters should be applied together."""

    response = client.get(
        "/api/dataset/games",
        params={
            "platform": "Wii",
            "genre": "Sports",
            "publisher": "Nintendo",
            "year_from": 2006,
            "year_to": 2010,
            "page_size": 100,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_items"] >= 1

    for game in data["items"]:
        assert game["platform"].casefold() == "wii"
        assert game["genre"].casefold() == "sports"
        assert game["publisher"].casefold() == "nintendo"
        assert game["year_of_release"] is not None
        assert 2006 <= game["year_of_release"] <= 2010


def test_year_range_filter(client):
    """Only games within the requested release-year range are returned."""

    response = client.get(
        "/api/dataset/games",
        params={
            "year_from": 2010,
            "year_to": 2015,
            "page_size": 100,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_items"] > 0

    for game in data["items"]:
        assert game["year_of_release"] is not None
        assert 2010 <= game["year_of_release"] <= 2015


def test_sales_sorting_ascending_and_descending(client):
    """Global sales should respect the requested sort direction."""

    descending = client.get(
        "/api/dataset/games",
        params={
            "sort_by": "global_sales",
            "sort_order": "desc",
            "page_size": 10,
        },
    )

    ascending = client.get(
        "/api/dataset/games",
        params={
            "sort_by": "global_sales",
            "sort_order": "asc",
            "page_size": 10,
        },
    )

    assert descending.status_code == 200
    assert ascending.status_code == 200

    descending_values = [
        game["global_sales_millions"]
        for game in descending.json()["items"]
    ]

    ascending_values = [
        game["global_sales_millions"]
        for game in ascending.json()["items"]
    ]

    assert descending_values == sorted(
        descending_values,
        reverse=True,
    )

    assert ascending_values == sorted(ascending_values)


def test_pagination_returns_distinct_records(client):
    """Adjacent pages must not repeat records."""

    first_response = client.get(
        "/api/dataset/games",
        params={
            "page": 1,
            "page_size": 20,
        },
    )

    second_response = client.get(
        "/api/dataset/games",
        params={
            "page": 2,
            "page_size": 20,
        },
    )

    assert first_response.status_code == 200
    assert second_response.status_code == 200

    first_data = first_response.json()
    second_data = second_response.json()

    first_ids = {
        game["record_id"]
        for game in first_data["items"]
    }

    second_ids = {
        game["record_id"]
        for game in second_data["items"]
    }

    assert len(first_ids) == 20
    assert len(second_ids) == 20
    assert first_ids.isdisjoint(second_ids)

    assert first_data["total_items"] == second_data["total_items"]
    assert second_data["page"] == 2


def test_empty_search_returns_empty_results(client):
    """A search with no matching games should return an empty page."""

    response = client.get(
        "/api/dataset/games",
        params={
            "q": "gamescope-no-such-game-987654",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["items"] == []
    assert data["total_items"] == 0
    assert data["total_pages"] == 1


def test_search_treats_special_characters_literally(client):
    """Search input must not be interpreted as a regular expression."""

    response = client.get(
        "/api/dataset/games",
        params={
            "q": "[",
        },
    )

    assert response.status_code == 200


def test_invalid_year_range_returns_422(client):
    """The start year must not be later than the end year."""

    response = client.get(
        "/api/dataset/games",
        params={
            "year_from": 2015,
            "year_to": 2010,
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "params",
    [
        {"page": 0},
        {"page_size": 0},
        {"page_size": 101},
        {"sort_by": "invalid_column"},
        {"sort_order": "sideways"},
        {"year_from": 1960},
    ],
)
def test_invalid_query_parameters_return_422(client, params):
    """Invalid pagination, sorting, or year parameters are rejected."""

    response = client.get(
        "/api/dataset/games",
        params=params,
    )

    assert response.status_code == 422