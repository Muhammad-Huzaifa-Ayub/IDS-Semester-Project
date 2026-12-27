"""
GameScope Dataset Explorer API.

Provides server-side search, filtering, sorting, pagination,
and filter options for the cleaned video game dataset.
"""

from __future__ import annotations

import logging
import math
import re
from functools import lru_cache
from pathlib import Path
from typing import Literal

import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field


logger = logging.getLogger("gamescope.api.dataset")

router = APIRouter(
    prefix="/api/dataset",
    tags=["Dataset Explorer"],
)

GAMESCOPE_DIR = Path(__file__).resolve().parents[1]

DATASET_PATH = (
    GAMESCOPE_DIR
    / "data"
    / "processed"
    / "cleaned_games.csv"
)

REQUIRED_COLUMNS = {
    "Name",
    "Platform",
    "Year_of_Release",
    "Genre",
    "Publisher",
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales",
    "Critic_Score",
    "Critic_Count",
    "User_Score",
    "User_Count",
    "Developer",
    "Rating",
}


# ============================================================
# RESPONSE SCHEMAS
# ============================================================

class DatasetBaseModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DatasetGame(DatasetBaseModel):
    """One cleaned video game record."""

    record_id: int

    name: str
    platform: str
    year_of_release: int | None = None
    genre: str
    publisher: str

    na_sales_millions: float = Field(ge=0)
    eu_sales_millions: float = Field(ge=0)
    jp_sales_millions: float = Field(ge=0)
    other_sales_millions: float = Field(ge=0)
    global_sales_millions: float = Field(ge=0)

    critic_score: float | None = None
    critic_count: int | None = None
    user_score: str | None = None
    user_count: int | None = None

    developer: str
    rating: str | None = None


class DatasetOptionsResponse(DatasetBaseModel):
    """Available values for the Dataset Explorer filters."""

    total_records: int

    platforms: list[str]
    genres: list[str]
    publishers: list[str]
    years: list[int]


class DatasetGamesResponse(DatasetBaseModel):
    """Paginated dataset search results."""

    items: list[DatasetGame]

    page: int
    page_size: int

    total_items: int
    total_pages: int

    sort_by: str
    sort_order: str


# ============================================================
# DATA LOADING AND NORMALIZATION
# ============================================================

@lru_cache(maxsize=1)
def _load_dataset() -> pd.DataFrame:
    """
    Load and normalize the cleaned CSV once per API process.

    The cached dataframe is treated as read-only by the endpoints.
    Search and sorting operations work on copies.
    """

    if not DATASET_PATH.is_file():
        raise FileNotFoundError(
            "The cleaned GameScope dataset was not found."
        )

    dataframe = pd.read_csv(DATASET_PATH)

    if dataframe.empty:
        raise ValueError(
            "The cleaned GameScope dataset is empty."
        )

    missing_columns = REQUIRED_COLUMNS - set(dataframe.columns)

    if missing_columns:
        raise ValueError(
            "The dataset is missing required columns: "
            + ", ".join(sorted(missing_columns))
        )

    dataframe = dataframe.copy()

    # Preserve the original CSV row position as a stable
    # identifier for the current dataset version.
    dataframe.insert(
        0,
        "_record_id",
        range(1, len(dataframe) + 1),
    )

    # Normalize categorical fields.
    text_columns = [
        "Name",
        "Platform",
        "Genre",
        "Publisher",
        "Developer",
    ]

    for column in text_columns:
        dataframe[column] = (
            dataframe[column]
            .fillna("Unknown")
            .astype(str)
            .str.strip()
            .replace("", "Unknown")
        )

    # Convert numeric fields safely.
    numeric_columns = [
        "Year_of_Release",
        "NA_Sales",
        "EU_Sales",
        "JP_Sales",
        "Other_Sales",
        "Global_Sales",
        "Critic_Score",
        "Critic_Count",
        "User_Count",
    ]

    for column in numeric_columns:
        dataframe[column] = pd.to_numeric(
            dataframe[column],
            errors="coerce",
        )

    # Missing sales are treated as zero for display and sorting.
    sales_columns = [
        "NA_Sales",
        "EU_Sales",
        "JP_Sales",
        "Other_Sales",
        "Global_Sales",
    ]

    for column in sales_columns:
        dataframe[column] = (
            dataframe[column]
            .fillna(0)
            .clip(lower=0)
        )

    return dataframe


def _get_dataset() -> pd.DataFrame:
    """Return dataset content or a controlled API error."""

    try:
        return _load_dataset()

    except FileNotFoundError:
        logger.exception(
            "Dataset Explorer CSV file is unavailable."
        )

        raise HTTPException(
            status_code=503,
            detail="The GameScope dataset is unavailable.",
        )

    except Exception:
        logger.exception(
            "Dataset Explorer could not load the CSV file."
        )

        raise HTTPException(
            status_code=500,
            detail="The GameScope dataset could not be loaded.",
        )


# ============================================================
# VALUE CONVERSION HELPERS
# ============================================================

def _text_value(value) -> str:
    """Convert a dataset value into safe display text."""

    if pd.isna(value):
        return "Unknown"

    cleaned = str(value).strip()

    return cleaned if cleaned else "Unknown"


def _optional_text(value) -> str | None:
    """Convert missing text values into JSON null."""

    if pd.isna(value):
        return None

    cleaned = str(value).strip()

    return cleaned if cleaned else None


def _optional_float(value) -> float | None:
    """Convert a value to float while preserving missing values."""

    if pd.isna(value):
        return None

    return float(value)


def _optional_int(value) -> int | None:
    """Convert a numeric value to int while preserving missing values."""

    if pd.isna(value):
        return None

    return int(round(float(value)))


def _unique_text_values(series: pd.Series) -> list[str]:
    """Return distinct, sorted, nonempty category options."""

    values = {
        _text_value(value)
        for value in series
    }

    return sorted(
        values,
        key=str.casefold,
    )


def _serialize_game(row: pd.Series) -> DatasetGame:
    """Convert a dataframe record into its validated API schema."""

    return DatasetGame(
        record_id=int(row["_record_id"]),
        name=_text_value(row["Name"]),
        platform=_text_value(row["Platform"]),
        year_of_release=_optional_int(
            row["Year_of_Release"]
        ),
        genre=_text_value(row["Genre"]),
        publisher=_text_value(row["Publisher"]),
        na_sales_millions=float(row["NA_Sales"]),
        eu_sales_millions=float(row["EU_Sales"]),
        jp_sales_millions=float(row["JP_Sales"]),
        other_sales_millions=float(row["Other_Sales"]),
        global_sales_millions=float(row["Global_Sales"]),
        critic_score=_optional_float(
            row["Critic_Score"]
        ),
        critic_count=_optional_int(
            row["Critic_Count"]
        ),
        user_score=_optional_text(row["User_Score"]),
        user_count=_optional_int(row["User_Count"]),
        developer=_text_value(row["Developer"]),
        rating=_optional_text(row["Rating"]),
    )


# ============================================================
# FILTER OPTIONS
# ============================================================

@router.get(
    "/options",
    response_model=DatasetOptionsResponse,
    summary="Get Dataset Explorer filter options",
)
def get_dataset_options() -> DatasetOptionsResponse:
    """Return available platforms, genres, publishers, and years."""

    dataframe = _get_dataset()

    valid_years = dataframe["Year_of_Release"].dropna()

    return DatasetOptionsResponse(
        total_records=len(dataframe),
        platforms=_unique_text_values(
            dataframe["Platform"]
        ),
        genres=_unique_text_values(
            dataframe["Genre"]
        ),
        publishers=_unique_text_values(
            dataframe["Publisher"]
        ),
        years=sorted(
            {
                int(year)
                for year in valid_years
            }
        ),
    )


# ============================================================
# DATASET SEARCH, FILTERING, SORTING AND PAGINATION
# ============================================================

@router.get(
    "/games",
    response_model=DatasetGamesResponse,
    summary="Search and browse cleaned game records",
)
def get_dataset_games(
    q: str | None = Query(
        default=None,
        max_length=120,
        description="Search game names. Partial matches are supported.",
    ),
    platform: str | None = Query(
        default=None,
        max_length=100,
    ),
    genre: str | None = Query(
        default=None,
        max_length=100,
    ),
    publisher: str | None = Query(
        default=None,
        max_length=200,
    ),
    year_from: int | None = Query(
        default=None,
        ge=1970,
        le=2035,
    ),
    year_to: int | None = Query(
        default=None,
        ge=1970,
        le=2035,
    ),
    sort_by: Literal[
        "name",
        "year",
        "global_sales",
        "critic_score",
        "user_score",
    ] = "global_sales",
    sort_order: Literal[
        "asc",
        "desc",
    ] = "desc",
    page: int = Query(
        default=1,
        ge=1,
    ),
    page_size: int = Query(
        default=25,
        ge=1,
        le=100,
    ),
) -> DatasetGamesResponse:
    """
    Return matching game records.

    Filtering and sorting are performed on the backend before
    pagination. The browser receives only the requested page.
    """

    if (
        year_from is not None
        and year_to is not None
        and year_from > year_to
    ):
        raise HTTPException(
            status_code=422,
            detail="year_from cannot be greater than year_to.",
        )

    original = _get_dataset()

    # Work on a copy so the cached source is never modified.
    dataframe = original.copy()

    # --------------------------------------------------------
    # Game title search
    # --------------------------------------------------------

    if q and q.strip():
        search_text = re.escape(q.strip())

        matching_names = dataframe["Name"].str.contains(
            search_text,
            case=False,
            regex=True,
            na=False,
        )

        dataframe = dataframe.loc[matching_names]

    # --------------------------------------------------------
    # Category filters
    # --------------------------------------------------------

    category_filters = {
        "Platform": platform,
        "Genre": genre,
        "Publisher": publisher,
    }

    for column, selected_value in category_filters.items():
        if selected_value and selected_value.strip():
            normalized_value = selected_value.strip().casefold()

            matches = (
                dataframe[column]
                .str.casefold()
                .eq(normalized_value)
            )

            dataframe = dataframe.loc[matches]

    # --------------------------------------------------------
    # Release year range
    # --------------------------------------------------------

    if year_from is not None:
        dataframe = dataframe.loc[
            dataframe["Year_of_Release"] >= year_from
        ]

    if year_to is not None:
        dataframe = dataframe.loc[
            dataframe["Year_of_Release"] <= year_to
        ]

    # Total must be calculated after filtering but before pagination.
    total_items = int(len(dataframe))

    # --------------------------------------------------------
    # Sorting
    # --------------------------------------------------------

    sort_columns = {
        "name": "Name",
        "year": "Year_of_Release",
        "global_sales": "Global_Sales",
        "critic_score": "Critic_Score",
        "user_score": "User_Score",
    }

    sort_column = sort_columns[sort_by]

    # User_Score can contain values such as "tbd".
    # Numeric scores are sorted numerically; nonnumeric values
    # are kept at the bottom.
    if sort_by == "user_score":
        dataframe["_user_score_sort"] = pd.to_numeric(
            dataframe["User_Score"],
            errors="coerce",
        )

        sort_column = "_user_score_sort"

    ascending = sort_order == "asc"

    order_columns = [sort_column]
    order_directions = [ascending]

    # Provide deterministic ordering when values are tied.
    if sort_column != "Name":
        order_columns.append("Name")
        order_directions.append(True)

    dataframe = dataframe.sort_values(
        by=order_columns,
        ascending=order_directions,
        na_position="last",
        kind="mergesort",
    )

    # --------------------------------------------------------
    # Pagination
    # --------------------------------------------------------

    total_pages = max(
        1,
        math.ceil(total_items / page_size),
    )

    # Clamp a requested page to the last available page.
    effective_page = min(page, total_pages)

    start_index = (effective_page - 1) * page_size
    end_index = start_index + page_size

    page_dataframe = dataframe.iloc[
        start_index:end_index
    ]

    items = [
        _serialize_game(row)
        for _, row in page_dataframe.iterrows()
    ]

    logger.info(
        "Dataset Explorer returned %s of %s matching records "
        "(page %s, page size %s).",
        len(items),
        total_items,
        effective_page,
        page_size,
    )

    return DatasetGamesResponse(
        items=items,
        page=effective_page,
        page_size=page_size,
        total_items=total_items,
        total_pages=total_pages,
        sort_by=sort_by,
        sort_order=sort_order,
    )