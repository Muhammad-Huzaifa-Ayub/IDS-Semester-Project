"""
GameScope dashboard analytics API.

Reads the existing cleaned dataset and produces
real market intelligence aggregates for the frontend.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path
from typing import Optional

import pandas as pd
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field


logger = logging.getLogger("gamescope.api.analytics")

router = APIRouter(
    prefix="/api/analytics",
    tags=["Analytics"],
)

# Resolve the dataset relative to this module.
GAMESCOPE_DIR = Path(__file__).resolve().parents[1]

DATASET_PATH = (
    GAMESCOPE_DIR
    / "data"
    / "processed"
    / "cleaned_games.csv"
)


# ============================================================
# RESPONSE SCHEMAS
# ============================================================

class AnalyticsBaseModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DatasetSummary(AnalyticsBaseModel):
    total_games: int = Field(ge=0)
    total_platforms: int = Field(ge=0)
    total_genres: int = Field(ge=0)
    total_publishers: int = Field(ge=0)

    total_global_sales_millions: float = Field(ge=0)

    first_release_year: Optional[int] = None
    last_release_year: Optional[int] = None


class CategorySales(AnalyticsBaseModel):
    category: str
    sales_millions: float = Field(ge=0)
    game_count: int = Field(ge=0)


class RegionalSales(AnalyticsBaseModel):
    region: str
    sales_millions: float = Field(ge=0)


class AnnualSales(AnalyticsBaseModel):
    year: int
    sales_millions: float = Field(ge=0)
    game_count: int = Field(ge=0)


class TopGame(AnalyticsBaseModel):
    name: str
    platform: str
    year_of_release: Optional[int] = None
    genre: str
    global_sales_millions: float = Field(ge=0)


class AnalyticsOverviewResponse(AnalyticsBaseModel):
    summary: DatasetSummary
    regional_sales: list[RegionalSales]
    genre_sales: list[CategorySales]
    platform_sales: list[CategorySales]
    annual_sales: list[AnnualSales]
    top_publishers: list[CategorySales]
    top_games: list[TopGame]


# ============================================================
# DATA AGGREGATION
# ============================================================

def _category_sales(
    dataframe: pd.DataFrame,
    column: str,
    limit: Optional[int] = None,
) -> list[CategorySales]:
    """Aggregate global sales and game counts by category."""

    grouped = (
        dataframe.groupby(column)
        .agg(
            sales_millions=("Global_Sales", "sum"),
            game_count=("Name", "count"),
        )
        .reset_index()
        .sort_values(
            ["sales_millions", column],
            ascending=[False, True],
        )
    )

    if limit is not None:
        grouped = grouped.head(limit)

    return [
        CategorySales(
            category=str(row[column]),
            sales_millions=round(
                float(row["sales_millions"]),
                2,
            ),
            game_count=int(row["game_count"]),
        )
        for _, row in grouped.iterrows()
    ]


@lru_cache(maxsize=1)
def _build_analytics_overview() -> AnalyticsOverviewResponse:
    """
    Load the cleaned dataset and calculate dashboard analytics.

    The result is cached for the lifetime of the API process,
    avoiding unnecessary repeated CSV reads.
    """

    if not DATASET_PATH.is_file():
        raise FileNotFoundError(
            "The cleaned GameScope dataset was not found."
        )

    dataframe = pd.read_csv(DATASET_PATH)

    required_columns = {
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
    }

    missing_columns = (
        required_columns - set(dataframe.columns)
    )

    if missing_columns:
        raise ValueError(
            "The cleaned dataset is missing required columns: "
            + ", ".join(sorted(missing_columns))
        )

    if dataframe.empty:
        raise ValueError(
            "The cleaned GameScope dataset is empty."
        )

    # Normalize category values for reliable aggregation.
    for column in [
        "Name",
        "Platform",
        "Genre",
        "Publisher",
    ]:
        dataframe[column] = (
            dataframe[column]
            .fillna("Unknown")
            .astype(str)
            .str.strip()
            .replace("", "Unknown")
        )

    # Convert sales values safely to numeric data.
    sales_columns = [
        "NA_Sales",
        "EU_Sales",
        "JP_Sales",
        "Other_Sales",
        "Global_Sales",
    ]

    for column in sales_columns:
        dataframe[column] = (
            pd.to_numeric(
                dataframe[column],
                errors="coerce",
            )
            .fillna(0)
            .clip(lower=0)
        )

    dataframe["Year_of_Release"] = pd.to_numeric(
        dataframe["Year_of_Release"],
        errors="coerce",
    )

    # --------------------------------------------------------
    # Dataset summary
    # --------------------------------------------------------

    valid_years = dataframe["Year_of_Release"].dropna()

    first_year = (
        int(valid_years.min())
        if not valid_years.empty
        else None
    )

    last_year = (
        int(valid_years.max())
        if not valid_years.empty
        else None
    )

    summary = DatasetSummary(
        total_games=int(len(dataframe)),
        total_platforms=int(
            dataframe["Platform"].nunique()
        ),
        total_genres=int(
            dataframe["Genre"].nunique()
        ),
        total_publishers=int(
            dataframe["Publisher"].nunique()
        ),
        total_global_sales_millions=round(
            float(dataframe["Global_Sales"].sum()),
            2,
        ),
        first_release_year=first_year,
        last_release_year=last_year,
    )

    # --------------------------------------------------------
    # Regional sales
    # --------------------------------------------------------

    regional_columns = [
        ("North America", "NA_Sales"),
        ("Europe", "EU_Sales"),
        ("Japan", "JP_Sales"),
        ("Other", "Other_Sales"),
    ]

    regional_sales = [
        RegionalSales(
            region=region,
            sales_millions=round(
                float(dataframe[column].sum()),
                2,
            ),
        )
        for region, column in regional_columns
    ]

    # --------------------------------------------------------
    # Genre sales
    # --------------------------------------------------------

    genre_sales = _category_sales(
        dataframe,
        "Genre",
    )

    # --------------------------------------------------------
    # Platform sales
    # --------------------------------------------------------

    platform_sales = _category_sales(
        dataframe,
        "Platform",
    )

    # --------------------------------------------------------
    # Publisher sales
    # --------------------------------------------------------

    top_publishers = _category_sales(
        dataframe,
        "Publisher",
        limit=10,
    )

    # --------------------------------------------------------
    # Annual sales trends
    # --------------------------------------------------------

    annual_dataframe = (
        dataframe.dropna(
            subset=["Year_of_Release"]
        )
        .groupby("Year_of_Release")
        .agg(
            sales_millions=("Global_Sales", "sum"),
            game_count=("Name", "count"),
        )
        .reset_index()
        .sort_values("Year_of_Release")
    )

    annual_sales = [
        AnnualSales(
            year=int(row["Year_of_Release"]),
            sales_millions=round(
                float(row["sales_millions"]),
                2,
            ),
            game_count=int(row["game_count"]),
        )
        for _, row in annual_dataframe.iterrows()
    ]

    # --------------------------------------------------------
    # Top 10 best-selling games
    # --------------------------------------------------------

    top_dataframe = (
        dataframe.sort_values(
            ["Global_Sales", "Name"],
            ascending=[False, True],
        )
        .head(10)
    )

    top_games = [
        TopGame(
            name=str(row["Name"]),
            platform=str(row["Platform"]),
            year_of_release=(
                int(row["Year_of_Release"])
                if pd.notna(row["Year_of_Release"])
                else None
            ),
            genre=str(row["Genre"]),
            global_sales_millions=round(
                float(row["Global_Sales"]),
                2,
            ),
        )
        for _, row in top_dataframe.iterrows()
    ]

    return AnalyticsOverviewResponse(
        summary=summary,
        regional_sales=regional_sales,
        genre_sales=genre_sales,
        platform_sales=platform_sales,
        annual_sales=annual_sales,
        top_publishers=top_publishers,
        top_games=top_games,
    )


# ============================================================
# API ENDPOINT
# ============================================================

@router.get(
    "/overview",
    response_model=AnalyticsOverviewResponse,
    summary="Retrieve GameScope dashboard analytics",
)
def get_analytics_overview() -> AnalyticsOverviewResponse:
    """Return actual sales and market statistics from the dataset."""

    try:
        return _build_analytics_overview()

    except FileNotFoundError:
        logger.exception(
            "GameScope analytics dataset is unavailable."
        )

        raise HTTPException(
            status_code=503,
            detail="The GameScope analytics dataset is unavailable.",
        )

    except Exception:
        logger.exception(
            "Failed to generate GameScope dashboard analytics."
        )

        raise HTTPException(
            status_code=500,
            detail="Dashboard analytics could not be generated.",
        )