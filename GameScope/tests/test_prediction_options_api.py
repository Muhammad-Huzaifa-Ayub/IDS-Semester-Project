"""Tests for GameScope prediction input options."""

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


def test_prediction_options_endpoint(client):
    response = client.get(
        "/api/prediction/options"
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data["platforms"]) == 31
    assert len(data["genres"]) == 12
    assert len(data["publishers"]) == 580
    assert len(data["developers"]) == 1697

    assert "PS4" in data["platforms"]
    assert "Action" in data["genres"]
    assert 2015 in data["years"]
    assert "Electronic Arts" in data["publishers"]
    assert "Ubisoft" in data["developers"]


def test_prediction_options_have_no_duplicates(client):
    response = client.get(
        "/api/prediction/options"
    )

    assert response.status_code == 200

    data = response.json()

    for field in [
        "platforms",
        "genres",
        "years",
        "publishers",
        "developers",
    ]:
        assert len(data[field]) == len(set(data[field]))


def test_prediction_years_are_sorted(client):
    response = client.get(
        "/api/prediction/options"
    )

    assert response.status_code == 200

    years = response.json()["years"]

    assert years == sorted(years)