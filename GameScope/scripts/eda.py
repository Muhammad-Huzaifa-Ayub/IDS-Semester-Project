
# ============================================================
# GAMESCOPE - EXPLORATORY DATA ANALYSIS
# Project: Video Game Market Intelligence
# Dataset: Video Game Sales with Ratings
# ============================================================

import json
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

import matplotlib
matplotlib.use("Agg")

import matplotlib.pyplot as plt
import seaborn as sns


# ============================================================
# 1. CONFIGURATION
# ============================================================

warnings.filterwarnings("ignore", category=FutureWarning)

ROOT = Path(__file__).resolve().parents[1]

DATA_FILE = ROOT / "data" / "processed" / "cleaned_games.csv"

REPORT_DIR = ROOT / "reports"
FIGURE_DIR = REPORT_DIR / "figures"
TABLE_DIR = REPORT_DIR / "tables"

FIGURE_DIR.mkdir(parents=True, exist_ok=True)
TABLE_DIR.mkdir(parents=True, exist_ok=True)

RANDOM_STATE = 42

# Consistent professional chart formatting
sns.set_theme(
    style="whitegrid",
    context="notebook",
    font_scale=1.0
)

plt.rcParams["figure.figsize"] = (11, 6)
plt.rcParams["axes.titleweight"] = "bold"
plt.rcParams["axes.titlesize"] = 14
plt.rcParams["axes.labelsize"] = 11


print("\n" + "=" * 65)
print("              GAMESCOPE - EDA PIPELINE")
print("=" * 65)


# ============================================================
# 2. LOAD AND VALIDATE DATASET
# ============================================================

if not DATA_FILE.exists():
    raise FileNotFoundError(
        f"Cleaned dataset not found: {DATA_FILE}"
    )

df = pd.read_csv(
    DATA_FILE,
    low_memory=False
)

df.columns = df.columns.str.strip()

print("\nDataset loaded successfully.")
print("Dataset shape:", df.shape)


required_columns = [
    "Name",
    "Platform",
    "Year_of_Release",
    "Genre",
    "Publisher",
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales"
]

missing_columns = [
    column for column in required_columns
    if column not in df.columns
]

if missing_columns:
    raise ValueError(
        f"Missing required columns: {missing_columns}"
    )


# Convert relevant numerical fields
numeric_columns = [
    "Year_of_Release",
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales",
    "Critic_Score",
    "Critic_Count",
    "User_Score",
    "User_Count"
]

for column in numeric_columns:

    if column in df.columns:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

        df[column] = df[column].replace(
            [np.inf, -np.inf],
            np.nan
        )


# Remove records with invalid sales targets from EDA.
# The cleaned dataset should already have none.

df = df.dropna(
    subset=["Global_Sales"]
).copy()

df = df[
    df["Global_Sales"] >= 0
].copy()

if df.empty:
    raise ValueError("No valid records available for EDA.")


# Ensure text columns are usable
for column in ["Name", "Platform", "Genre", "Publisher"]:

    df[column] = df[column].astype("string").str.strip()


print("\nValid records for analysis:", len(df))
print("Available columns:", len(df.columns))


# ============================================================
# 3. BASIC DATASET PROFILE
# ============================================================

total_records = int(len(df))

unique_games = int(df["Name"].nunique())

unique_platforms = int(
    df["Platform"].nunique()
)

unique_genres = int(
    df.loc[
        df["Genre"].str.lower() != "unknown",
        "Genre"
    ].nunique()
)

unique_publishers = int(
    df.loc[
        df["Publisher"].str.lower() != "unknown",
        "Publisher"
    ].nunique()
)

total_global_sales = float(
    df["Global_Sales"].sum()
)

mean_global_sales = float(
    df["Global_Sales"].mean()
)

median_global_sales = float(
    df["Global_Sales"].median()
)

maximum_global_sales = float(
    df["Global_Sales"].max()
)

minimum_global_sales = float(
    df["Global_Sales"].min()
)

sales_skewness = float(
    df["Global_Sales"].skew()
)


print("\n" + "=" * 65)
print("                  DATASET OVERVIEW")
print("=" * 65)

print("Total records:", total_records)
print("Unique game titles:", unique_games)
print("Unique platforms:", unique_platforms)
print("Unique genres:", unique_genres)
print("Unique publishers:", unique_publishers)

print("\nGlobal Sales Statistics (Millions):")

print("Total:", round(total_global_sales, 3))
print("Mean:", round(mean_global_sales, 4))
print("Median:", round(median_global_sales, 4))
print("Maximum:", round(maximum_global_sales, 4))
print("Minimum:", round(minimum_global_sales, 4))
print("Skewness:", round(sales_skewness, 4))


# ============================================================
# 4. HELPER FUNCTIONS
# ============================================================

def save_chart(filename):

    output_path = FIGURE_DIR / filename

    plt.tight_layout()

    plt.savefig(
        output_path,
        dpi=200,
        bbox_inches="tight",
        facecolor="white"
    )

    plt.close()

    print("[SAVED CHART]", filename)


def save_table(data, filename):

    output_path = TABLE_DIR / filename

    data.to_csv(
        output_path,
        index=False
    )

    print("[SAVED TABLE]", filename)


def valid_category_data(column):

    return df[
        df[column].notna()
        &
        (df[column].str.strip() != "")
        &
        (df[column].str.lower() != "unknown")
    ].copy()


def create_category_summary(column):

    category_data = valid_category_data(column)

    summary = (
        category_data
        .groupby(column)
        .agg(
            total_global_sales_millions=(
                "Global_Sales", "sum"
            ),
            record_count=(
                "Global_Sales", "size"
            ),
            unique_game_titles=(
                "Name", "nunique"
            )
        )
        .reset_index()
        .sort_values(
            "total_global_sales_millions",
            ascending=False
        )
    )

    return summary


# ============================================================
# 5. PREPARE AGGREGATED DATA
# ============================================================

print("\nPreparing analytical tables...")

genre_summary = create_category_summary("Genre")

platform_summary = create_category_summary("Platform")

publisher_summary = create_category_summary("Publisher")

if genre_summary.empty or platform_summary.empty or publisher_summary.empty:
    raise ValueError(
        "One or more category summaries are empty. "
        "Check the dataset categories."
    )


# Top games aggregated across platforms
top_games = (
    df.groupby("Name")
    .agg(
        total_global_sales_millions=(
            "Global_Sales", "sum"
        ),
        platform_count=(
            "Platform", "nunique"
        ),
        record_count=(
            "Global_Sales", "size"
        )
    )
    .reset_index()
    .sort_values(
        "total_global_sales_millions",
        ascending=False
    )
    .head(10)
)


# Annual sales and releases
year_data = df.dropna(
    subset=["Year_of_Release"]
).copy()

year_data = year_data[
    year_data["Year_of_Release"].between(1970, 2026)
].copy()

year_data["Year_of_Release"] = (
    year_data["Year_of_Release"].round().astype(int)
)

annual_summary = (
    year_data.groupby("Year_of_Release")
    .agg(
        total_global_sales_millions=(
            "Global_Sales", "sum"
        ),
        game_platform_records=(
            "Global_Sales", "size"
        ),
        unique_game_titles=(
            "Name", "nunique"
        )
    )
    .reset_index()
    .sort_values("Year_of_Release")
)


if annual_summary.empty:
    raise ValueError(
        "No valid release-year records available."
    )


# Regional sales totals
regional_columns = [
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales"
]

regional_summary = pd.DataFrame({
    "Region": regional_columns,
    "Total_Sales_Millions": [
        float(df[column].sum())
        for column in regional_columns
    ]
})

regional_summary = regional_summary.sort_values(
    "Total_Sales_Millions",
    ascending=False
)


# Regional sales by genre
genre_region_data = valid_category_data("Genre")

regional_genre_summary = (
    genre_region_data
    .groupby("Genre")[regional_columns]
    .sum()
)


# Save summary tables for later dashboard use
save_table(genre_summary, "genre_sales.csv")
save_table(platform_summary, "platform_sales.csv")
save_table(publisher_summary, "publisher_sales.csv")
save_table(top_games, "top_games.csv")
save_table(annual_summary, "annual_sales.csv")
save_table(regional_summary, "regional_sales.csv")


# ============================================================
# CHART 1 - GLOBAL SALES DISTRIBUTION
# ============================================================

print("\nGenerating visualization 1...")

plt.figure(figsize=(11, 6))

log_sales = np.log1p(
    df["Global_Sales"].dropna()
)

sns.histplot(
    log_sales,
    bins=40,
    kde=True
)

plt.title(
    "Distribution of Global Video Game Sales"
)

plt.xlabel(
    "Log(1 + Global Sales in Millions)"
)

plt.ylabel("Number of Records")

save_chart("01_global_sales_distribution.png")


# ============================================================
# CHART 2 - GLOBAL SALES BOXPLOT
# ============================================================

print("Generating visualization 2...")

plt.figure(figsize=(11, 5))

sns.boxplot(
    x=df["Global_Sales"],
    showfliers=True
)

plt.xscale(
    "symlog",
    linthresh=0.1
)

plt.title(
    "Global Video Game Sales - Outlier Analysis"
)

plt.xlabel(
    "Global Sales (Millions, Symmetric Log Scale)"
)

save_chart("02_global_sales_boxplot.png")


# ============================================================
# CHART 3 - SALES BY GENRE
# ============================================================

print("Generating visualization 3...")

top_genres = genre_summary.head(10)

plt.figure(figsize=(11, 7))

sns.barplot(
    data=top_genres,
    x="total_global_sales_millions",
    y="Genre",
    order=top_genres["Genre"]
)

plt.title(
    "Top Game Genres by Total Global Sales"
)

plt.xlabel("Global Sales (Millions)")

plt.ylabel("Genre")

save_chart("03_sales_by_genre.png")


# ============================================================
# CHART 4 - SALES BY PLATFORM
# ============================================================

print("Generating visualization 4...")

top_platforms = platform_summary.head(10)

plt.figure(figsize=(11, 7))

sns.barplot(
    data=top_platforms,
    x="total_global_sales_millions",
    y="Platform",
    order=top_platforms["Platform"]
)

plt.title(
    "Top 10 Gaming Platforms by Global Sales"
)

plt.xlabel("Global Sales (Millions)")

plt.ylabel("Platform")

save_chart("04_sales_by_platform.png")


# ============================================================
# CHART 5 - HISTORICAL GLOBAL SALES TREND
# ============================================================

print("Generating visualization 5...")

plt.figure(figsize=(13, 6))

sns.lineplot(
    data=annual_summary,
    x="Year_of_Release",
    y="total_global_sales_millions",
    marker="o"
)

plt.title(
    "Historical Global Video Game Sales by Release Year"
)

plt.xlabel("Release Year")

plt.ylabel("Total Global Sales (Millions)")

plt.xticks(rotation=45)

save_chart("05_annual_sales_trend.png")


# ============================================================
# CHART 6 - GAME RELEASES BY YEAR
# ============================================================

print("Generating visualization 6...")

plt.figure(figsize=(13, 6))

sns.lineplot(
    data=annual_summary,
    x="Year_of_Release",
    y="unique_game_titles",
    marker="o"
)

plt.title(
    "Number of Distinct Game Titles Released by Year"
)

plt.xlabel("Release Year")

plt.ylabel("Distinct Game Titles")

plt.xticks(rotation=45)

save_chart("06_game_releases_by_year.png")


# ============================================================
# CHART 7 - REGIONAL SALES HEATMAP
# ============================================================

print("Generating visualization 7...")

plt.figure(figsize=(11, 8))

sns.heatmap(
    regional_genre_summary,
    annot=True,
    fmt=".1f",
    cmap="YlGnBu",
    linewidths=0.5,
    cbar_kws={
        "label": "Sales (Millions)"
    }
)

plt.title(
    "Regional Sales Distribution Across Game Genres"
)

plt.xlabel("Sales Region")

plt.ylabel("Genre")

save_chart("07_regional_sales_heatmap.png")


# ============================================================
# CHART 8 - TOP PUBLISHERS
# ============================================================

print("Generating visualization 8...")

top_publishers = publisher_summary.head(10)

plt.figure(figsize=(12, 7))

sns.barplot(
    data=top_publishers,
    x="total_global_sales_millions",
    y="Publisher",
    order=top_publishers["Publisher"]
)

plt.title(
    "Top 10 Video Game Publishers by Global Sales"
)

plt.xlabel("Global Sales (Millions)")

plt.ylabel("Publisher")

save_chart("08_top_publishers.png")


# ============================================================
# CHART 9 - CORRELATION HEATMAP
# ============================================================

print("Generating visualization 9...")

correlation_columns = [
    "Year_of_Release",
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales",
    "Critic_Score",
    "Critic_Count",
    "User_Score",
    "User_Count"
]

available_correlation_columns = [
    column
    for column in correlation_columns
    if column in df.columns
]

correlation_matrix = df[
    available_correlation_columns
].corr(
    method="spearman",
    min_periods=2
)

plt.figure(figsize=(12, 9))

sns.heatmap(
    correlation_matrix,
    annot=True,
    fmt=".2f",
    cmap="coolwarm",
    center=0,
    linewidths=0.5,
    cbar_kws={
        "label": "Spearman Correlation"
    }
)

plt.title(
    "Spearman Correlation Between Numerical Features"
)

save_chart("09_correlation_heatmap.png")

correlation_matrix.to_csv(
    TABLE_DIR / "correlation_matrix.csv"
)


# ============================================================
# CHART 10 - CRITIC SCORE VS GLOBAL SALES
# ============================================================

print("Generating visualization 10...")

if "Critic_Score" not in df.columns:

    raise ValueError(
        "Critic_Score column is required for chart 10."
    )

scatter_data = df[
    ["Critic_Score", "Global_Sales"]
].dropna().copy()

critic_valid_count = len(scatter_data)

plt.figure(figsize=(11, 7))

if not scatter_data.empty:

    # Limit displayed points for readability.
    if len(scatter_data) > 3500:

        scatter_data = scatter_data.sample(
            n=3500,
            random_state=RANDOM_STATE
        )

    scatter_data["Log_Global_Sales"] = np.log1p(
        scatter_data["Global_Sales"]
    )

    sns.regplot(
        data=scatter_data,
        x="Critic_Score",
        y="Log_Global_Sales",
        ci=None,
        scatter_kws={
            "alpha": 0.25,
            "s": 20
        },
        line_kws={
            "linewidth": 2
        }
    )

    plt.xlabel("Critic Score")

    plt.ylabel(
        "Log(1 + Global Sales in Millions)"
    )

else:

    plt.text(
        0.5,
        0.5,
        "No records with both critic scores and global sales",
        ha="center",
        va="center"
    )

plt.title(
    "Relationship Between Critic Scores and Global Sales"
)

save_chart("10_critic_score_vs_sales.png")


# ============================================================
# 6. GENERATE ACTUAL DATA-DRIVEN FINDINGS
# ============================================================

print("\nGenerating data-driven insights...")


top_genre = genre_summary.iloc[0]

top_platform = platform_summary.iloc[0]

top_publisher = publisher_summary.iloc[0]

top_game = top_games.iloc[0]

top_region = regional_summary.iloc[0]

top_year = annual_summary.loc[
    annual_summary[
        "total_global_sales_millions"
    ].idxmax()
]


# Calculate critic score correlation on all eligible records
critic_sales_data = df[
    ["Critic_Score", "Global_Sales"]
].dropna()

if len(critic_sales_data) >= 2:

    critic_sales_correlation = float(
        critic_sales_data.corr(
            method="spearman"
        ).iloc[0, 1]
    )

else:

    critic_sales_correlation = None


# ============================================================
# 7. CREATE EDA SUMMARY
# ============================================================

summary = {

    "project": "GameScope",

    "analysis": "Exploratory Data Analysis",

    "dataset_records": int(total_records),

    "unique_game_titles": int(unique_games),

    "unique_platforms": int(unique_platforms),

    "unique_genres": int(unique_genres),

    "unique_publishers": int(unique_publishers),

    "global_sales": {

        "total_millions": round(
            total_global_sales, 3
        ),

        "mean_millions": round(
            mean_global_sales, 4
        ),

        "median_millions": round(
            median_global_sales, 4
        ),

        "maximum_millions": round(
            maximum_global_sales, 4
        ),

        "minimum_millions": round(
            minimum_global_sales, 4
        ),

        "skewness": round(
            sales_skewness, 4
        )
    },

    "top_genre": str(top_genre["Genre"]),

    "top_genre_sales_millions": round(
        float(
            top_genre["total_global_sales_millions"]
        ), 3
    ),

    "top_platform": str(top_platform["Platform"]),

    "top_platform_sales_millions": round(
        float(
            top_platform["total_global_sales_millions"]
        ), 3
    ),

    "top_publisher": str(top_publisher["Publisher"]),

    "top_publisher_sales_millions": round(
        float(
            top_publisher["total_global_sales_millions"]
        ), 3
    ),

    "top_game": str(top_game["Name"]),

    "top_game_sales_millions": round(
        float(
            top_game["total_global_sales_millions"]
        ), 3
    ),

    "highest_sales_region": str(
        top_region["Region"]
    ),

    "highest_sales_year": int(
        top_year["Year_of_Release"]
    ),

    "highest_year_sales_millions": round(
        float(
            top_year["total_global_sales_millions"]
        ), 3
    ),

    "critic_score_sales_spearman_correlation": (
        round(critic_sales_correlation, 4)
        if critic_sales_correlation is not None
        else None
    ),

    "critic_score_valid_records": int(
        critic_valid_count
    ),

    "regional_sales": {
        str(row["Region"]): round(
            float(row["Total_Sales_Millions"]), 3
        )
        for _, row in regional_summary.iterrows()
    },

    "data_notes": [

        "Sales values are expressed in millions.",

        "Each record represents a game-platform observation.",

        "Game titles may appear on multiple platforms.",

        "The top game leaderboard aggregates sales across platforms.",

        "Missing release years are excluded from year-based analysis.",

        "Unknown publishers and genres are excluded from their respective category comparisons.",

        "Correlation describes association and does not establish causation.",

        "Regional sales columns are components of global sales and should not be used as prediction features for global sales."

    ]

}


# ============================================================
# 8. SAVE JSON SUMMARY
# ============================================================

summary_file = REPORT_DIR / "eda_summary.json"

with open(
    summary_file,
    "w",
    encoding="utf-8"
) as file:

    json.dump(
        summary,
        file,
        indent=4,
        allow_nan=False
    )

print("[SAVED] eda_summary.json")


# ============================================================
# 9. CREATE PROFESSIONAL EDA FINDINGS REPORT
# ============================================================

report_text = f"""
# GameScope - Exploratory Data Analysis Report

## 1. Project Overview

GameScope is a video game market intelligence project.
This report presents exploratory analysis of the
Video Game Sales with Ratings dataset.

## 2. Dataset Overview

| Metric | Result |
|---|---:|
| Dataset records | {total_records:,} |
| Unique game titles | {unique_games:,} |
| Gaming platforms | {unique_platforms} |
| Genres | {unique_genres} |
| Publishers | {unique_publishers} |
| Total global sales | {total_global_sales:,.3f} million |

The dataset contains historical video game sales information
and selected rating information.

Each row is treated as a game-platform observation.

## 3. Global Sales Statistics

| Statistic | Value |
|---|---:|
| Total sales | {total_global_sales:.3f} million |
| Mean sales | {mean_global_sales:.4f} million |
| Median sales | {median_global_sales:.4f} million |
| Maximum sales | {maximum_global_sales:.4f} million |
| Minimum sales | {minimum_global_sales:.4f} million |
| Sales skewness | {sales_skewness:.4f} |

### Interpretation

The mean and median should be examined together.
A large difference may indicate that a relatively small
number of highly successful games influence the average.

## 4. Key Analytical Findings

### Genre Analysis

The highest-selling genre by total recorded global sales
is **{top_genre['Genre']}**, with
{top_genre['total_global_sales_millions']:.3f} million.

### Platform Analysis

The highest-selling platform in the dataset is
**{top_platform['Platform']}**, with
{top_platform['total_global_sales_millions']:.3f} million.

### Publisher Analysis

The leading publisher by total recorded global sales is
**{top_publisher['Publisher']}**, with
{top_publisher['total_global_sales_millions']:.3f} million.

### Game Analysis

After aggregating records across platforms, the highest-selling
game title is **{top_game['Name']}**, with
{top_game['total_global_sales_millions']:.3f} million.

### Regional Analysis

The region with the highest recorded sales is
**{top_region['Region']}**.

### Annual Sales Analysis

The release year with the highest recorded annual sales is
**{int(top_year['Year_of_Release'])}**, with
{top_year['total_global_sales_millions']:.3f} million.

## 5. Critic Scores and Sales

Number of records containing both critic scores and global sales:
{critic_valid_count:,}.

Spearman correlation between critic score and global sales:
{critic_sales_correlation if critic_sales_correlation is not None else "Not available"}.

This is an association measure, not evidence that higher
critic scores cause higher sales.

## 6. Visualization Summary

Ten analytical visualizations were generated:

1. Global sales distribution.
2. Global sales boxplot and outlier analysis.
3. Sales by genre.
4. Sales by platform.
5. Historical annual sales trend.
6. Number of game titles by release year.
7. Regional sales heatmap by genre.
8. Top publishers.
9. Numerical feature correlation heatmap.
10. Critic scores versus global sales.

## 7. Important Analytical Limitations

- This is a historical dataset, not a complete representation
  of the current video game market.
- Some games appear on multiple platforms.
- Release-year analysis excludes records with missing years.
- Rating-related analyses use only records with available ratings.
- Global sales and regional sales are mathematically related.
- Correlation does not establish causation.
- Sales patterns in historical observations do not guarantee
  future commercial performance.

## 8. Output Files

- reports/figures/ : Ten visualization files.
- reports/tables/ : Aggregated analytical CSV tables.
- reports/eda_summary.json : Machine-readable analysis summary.
- reports/eda_findings.md : This report.

"""

findings_file = REPORT_DIR / "eda_findings.md"

with open(
    findings_file,
    "w",
    encoding="utf-8"
) as file:

    file.write(report_text)

print("[SAVED] eda_findings.md")


# ============================================================
# 10. AUTOMATED VERIFICATION
# ============================================================

print("\n" + "=" * 65)
print("                 EDA VERIFICATION")
print("=" * 65)


expected_charts = [

    "01_global_sales_distribution.png",

    "02_global_sales_boxplot.png",

    "03_sales_by_genre.png",

    "04_sales_by_platform.png",

    "05_annual_sales_trend.png",

    "06_game_releases_by_year.png",

    "07_regional_sales_heatmap.png",

    "08_top_publishers.png",

    "09_correlation_heatmap.png",

    "10_critic_score_vs_sales.png"

]

checks = {}

checks["cleaned_dataset_exists"] = DATA_FILE.exists()

checks["valid_records_available"] = len(df) > 0

checks["global_sales_has_no_missing_values"] = (
    df["Global_Sales"].notna().all()
)

checks["global_sales_is_non_negative"] = (
    (df["Global_Sales"] >= 0).all()
)

checks["all_10_charts_exist"] = all(
    (FIGURE_DIR / chart).exists()
    for chart in expected_charts
)

checks["all_charts_are_nonempty"] = all(
    (FIGURE_DIR / chart).exists()
    and (FIGURE_DIR / chart).stat().st_size > 0
    for chart in expected_charts
)

checks["summary_json_exists"] = summary_file.exists()

checks["findings_report_exists"] = findings_file.exists()

expected_tables = [

    "genre_sales.csv",

    "platform_sales.csv",

    "publisher_sales.csv",

    "top_games.csv",

    "annual_sales.csv",

    "regional_sales.csv",

    "correlation_matrix.csv"

]

checks["all_summary_tables_exist"] = all(
    (TABLE_DIR / table).exists()
    for table in expected_tables
)

# Validate JSON file
with open(
    summary_file,
    "r",
    encoding="utf-8"
) as file:

    loaded_summary = json.load(file)

checks["summary_json_is_valid"] = isinstance(
    loaded_summary,
    dict
)

# Verify report is not empty
checks["findings_report_is_nonempty"] = (
    findings_file.exists()
    and findings_file.stat().st_size > 0
)


for check_name, passed in checks.items():

    status = "PASS" if passed else "FAIL"

    print(f"{check_name}: {status}")


# ============================================================
# 11. FINAL RESULTS
# ============================================================

passed_count = sum(checks.values())

total_checks = len(checks)

print("\nVerification:", passed_count, "/", total_checks)

print("Figures folder:", FIGURE_DIR)

print("Tables folder:", TABLE_DIR)

print("EDA summary:", summary_file)

print("EDA report:", findings_file)


if not all(checks.values()):

    raise RuntimeError(
        "EDA verification failed. "
        "Please inspect the failed checks."
    )


print("\n" + "=" * 65)
print("          GAMESCOPE EDA COMPLETED SUCCESSFULLY")
print("=" * 65)

