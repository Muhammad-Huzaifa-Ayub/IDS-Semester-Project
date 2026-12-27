"""Automated tests for GameScope dashboard analytics."""

import pytest
from fastapi.testclient import TestClient

from GameScope.api.main import app


@pytest.fixture(scope="module")
def analytics_client():
    """Start the actual GameScope application."""

    with TestClient(
        app,
        raise_server_exceptions=False,
    ) as client:
        yield client


def test_analytics_overview_endpoint(analytics_client):
    """Verify dashboard analytics from the actual CSV."""

    response = analytics_client.get(
        "/api/analytics/overview"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["summary"]["total_games"] == 16717
    assert data["summary"]["total_platforms"] == 31
    assert data["summary"]["total_genres"] == 12
    assert data["summary"]["total_publishers"] == 580

    assert data["summary"]["total_global_sales_millions"] > 0

    assert len(data["regional_sales"]) == 4
    assert len(data["genre_sales"]) == 12
    assert len(data["platform_sales"]) == 31
    assert len(data["annual_sales"]) > 0
    assert len(data["top_publishers"]) == 10
    assert len(data["top_games"]) == 10


def test_genre_sales_match_dataset_total(analytics_client):
    """Genre aggregates must reconcile with global sales."""

    response = analytics_client.get(
        "/api/analytics/overview"
    )

    assert response.status_code == 200

    data = response.json()

    genre_total = sum(
        item["sales_millions"]
        for item in data["genre_sales"]
    )

    dataset_total = (
        data["summary"]["total_global_sales_millions"]
    )

    assert genre_total == pytest.approx(
        dataset_total,
        abs=0.1,
    )


def test_top_game_is_wii_sports(analytics_client):
    """Verify the actual top-selling game."""

    response = analytics_client.get(
        "/api/analytics/overview"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["top_games"][0]["name"] == "Wii Sports"
    assert (
        data["top_games"][0]["global_sales_millions"]
        == 82.53
    )


def test_annual_sales_are_chronological(analytics_client):
    """Annual sales data must be returned in year order."""

    response = analytics_client.get(
        "/api/analytics/overview"
    )

    assert response.status_code == 200

    years = [
        item["year"]
        for item in response.json()["annual_sales"]
    ]

    assert years == sorted(years)