"""GameScope prediction input options API."""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict

logger = logging.getLogger("gamescope.api.prediction")

router = APIRouter(
    prefix="/api/prediction",
    tags=["Prediction"],
)

GAMESCOPE_DIR = Path(__file__).resolve().parents[1]

DATASET_PATH = (
    GAMESCOPE_DIR
    / "data"
    / "processed"
    / "cleaned_games.csv"
)


class PredictionOptionsResponse(BaseModel):
    """Available values for the five ML input features."""

    model_config = ConfigDict(extra="forbid")

    platforms: list[str]
    genres: list[str]
    years: list[int]
    publishers: list[str]
    developers: list[str]


def _unique_text_values(series: pd.Series) -> list[str]:
    """Return sorted unique nonempty text values."""

    values = (
        series.fillna("Unknown")
        .astype(str)
        .str.strip()
        .replace("", "Unknown")
        .unique()
        .tolist()
    )

    return sorted(values, key=str.casefold)


@lru_cache(maxsize=1)
def _load_prediction_options() -> PredictionOptionsResponse:
    """Load prediction choices from the cleaned dataset."""

    if not DATASET_PATH.is_file():
        raise FileNotFoundError(
            "The cleaned GameScope dataset was not found."
        )

    required_columns = {
        "Platform",
        "Genre",
        "Year_of_Release",
        "Publisher",
        "Developer",
    }

    dataframe = pd.read_csv(
        DATASET_PATH,
        usecols=list(required_columns),
    )

    if dataframe.empty:
        raise ValueError(
            "The cleaned GameScope dataset is empty."
        )

    years = pd.to_numeric(
        dataframe["Year_of_Release"],
        errors="coerce",
    ).dropna()

    return PredictionOptionsResponse(
        platforms=_unique_text_values(
            dataframe["Platform"]
        ),
        genres=_unique_text_values(
            dataframe["Genre"]
        ),
        years=sorted(
            {
                int(year)
                for year in years
            }
        ),
        publishers=_unique_text_values(
            dataframe["Publisher"]
        ),
        developers=_unique_text_values(
            dataframe["Developer"]
        ),
    )


@router.get(
    "/options",
    response_model=PredictionOptionsResponse,
    summary="Get available sales prediction input options",
)
def get_prediction_options() -> PredictionOptionsResponse:
    """Return actual available model input values."""

    try:
        return _load_prediction_options()

    except FileNotFoundError:
        logger.exception(
            "Prediction options dataset is unavailable."
        )

        raise HTTPException(
            status_code=503,
            detail="The prediction dataset is unavailable.",
        )

    except Exception:
        logger.exception(
            "Failed to load prediction input options."
        )

        raise HTTPException(
            status_code=500,
            detail="Prediction options could not be loaded.",
        )