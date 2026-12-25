
"""
GameScope - Step 4: Machine Learning
------------------------------------
Train and evaluate:
1. DummyRegressor baseline (median strategy)
2. RandomForestRegressor

Leakage protection:
- Uses only pre-release attributes.
- Excludes all sales, regional sales, and post-release review information.
- Groups all records with the same game title into one split.

Outputs:
- Trained model pipeline (Joblib)
- Model metadata and feature schema
- Metrics JSON
- Model comparison CSV
- Feature importance CSV
- Test prediction CSV
- Four ML visualizations
- Markdown findings report
"""

from __future__ import annotations

import json
import math
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import joblib
import matplotlib

# Use a non-interactive backend so the script works in terminals and servers.
matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


# ============================================================
# 1. PROJECT PATHS AND CONFIGURATION
# ============================================================

# This script is located at GameScope/scripts/train_model.py.
# parents[1] resolves to the GameScope directory.
PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_PATH = (
    PROJECT_DIR
    / "data"
    / "processed"
    / "cleaned_games.csv"
)

MODELS_DIR = PROJECT_DIR / "models"

REPORTS_DIR = PROJECT_DIR / "reports"
ML_FIGURES_DIR = REPORTS_DIR / "ml_figures"
ML_TABLES_DIR = REPORTS_DIR / "ml_tables"

MODEL_PATH = MODELS_DIR / "random_forest_sales_pipeline.joblib"
METADATA_PATH = MODELS_DIR / "model_metadata.json"

METRICS_PATH = REPORTS_DIR / "ml_metrics.json"
FINDINGS_PATH = REPORTS_DIR / "ml_findings.md"

COMPARISON_PATH = ML_TABLES_DIR / "model_comparison.csv"
IMPORTANCE_PATH = ML_TABLES_DIR / "feature_importance.csv"
PREDICTIONS_PATH = ML_TABLES_DIR / "prediction_samples.csv"

TARGET = "Global_Sales"

# These are the only features allowed into the prediction model.
FEATURE_COLUMNS = [
    "Platform",
    "Genre",
    "Year_of_Release",
    "Publisher",
    "Developer",
]

CATEGORICAL_FEATURES = [
    "Platform",
    "Genre",
    "Publisher",
    "Developer",
]

NUMERIC_FEATURES = [
    "Year_of_Release",
]

# These fields must never be used as model inputs.
FORBIDDEN_FEATURES = {
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales",
    "Critic_Score",
    "Critic_Count",
    "User_Score",
    "User_Count",
}

RANDOM_STATE = 42
TEST_SIZE = 0.20

sns.set_theme(style="whitegrid", context="notebook")


# ============================================================
# 2. REUSABLE VERIFICATION FUNCTION
# ============================================================

VERIFICATION_COUNT = 0


def verify(condition: bool, message: str) -> None:
    """
    Print a successful verification or stop execution clearly
    when a critical requirement is not satisfied.
    """
    global VERIFICATION_COUNT

    if not condition:
        raise RuntimeError(f"VERIFICATION FAILED: {message}")

    VERIFICATION_COUNT += 1
    print(f"[PASS {VERIFICATION_COUNT:02d}] {message}")


# ============================================================
# 3. REUSABLE PREDICTION FUNCTIONS
# ============================================================

def load_saved_model(
    model_path: str | Path = MODEL_PATH,
) -> Pipeline:
    """
    Load the saved preprocessing + Random Forest pipeline.

    The preprocessing steps are included in the saved pipeline.
    """
    path = Path(model_path)

    if not path.exists():
        raise FileNotFoundError(
            f"Saved model was not found: {path}"
        )

    loaded_model = joblib.load(path)

    if not hasattr(loaded_model, "predict"):
        raise TypeError("The loaded artifact is not a prediction model.")

    return loaded_model


def _is_missing_value(value: Any) -> bool:
    """Safely identify a missing scalar input."""
    if value is None:
        return True

    try:
        result = pd.isna(value)
        return bool(result)
    except (TypeError, ValueError):
        return False


def prepare_prediction_input(
    game_attributes: Mapping[str, Any],
) -> pd.DataFrame:
    """
    Convert one game-attribute dictionary into the exact model
    input schema.

    All five feature keys must be supplied. Values may be None;
    the saved pipeline will impute missing values.
    """
    if not isinstance(game_attributes, Mapping):
        raise TypeError(
            "game_attributes must be a dictionary-like mapping."
        )

    supplied_keys = set(game_attributes.keys())
    expected_keys = set(FEATURE_COLUMNS)

    missing_keys = expected_keys - supplied_keys
    extra_keys = supplied_keys - expected_keys

    if missing_keys:
        raise ValueError(
            f"Missing required input fields: {sorted(missing_keys)}"
        )

    if extra_keys:
        raise ValueError(
            f"Unexpected input fields: {sorted(extra_keys)}"
        )

    prepared = {}

    for column in CATEGORICAL_FEATURES:
        value = game_attributes[column]

        if isinstance(value, (list, tuple, dict, set)):
            raise ValueError(
                f"{column} must be a single categorical value."
            )

        if _is_missing_value(value) or str(value).strip() == "":
            prepared[column] = np.nan
        else:
            prepared[column] = str(value).strip()

    for column in NUMERIC_FEATURES:
        value = game_attributes[column]

        if _is_missing_value(value):
            prepared[column] = np.nan
            continue

        try:
            number = float(value)
        except (TypeError, ValueError):
            number = np.nan

        if not math.isfinite(number):
            number = np.nan

        prepared[column] = number

    return pd.DataFrame(
        [prepared],
        columns=FEATURE_COLUMNS,
    )


def predict_global_sales(
    model: Pipeline,
    game_attributes: Mapping[str, Any],
) -> float:
    """
    Predict global sales for one game.

    Parameters
    ----------
    model:
        Loaded Random Forest pipeline from Joblib.

    game_attributes:
        Dictionary containing:
        Platform, Genre, Year_of_Release, Publisher, Developer.

        Missing values can be passed as None.

    Returns
    -------
    float
        Estimated Global_Sales in millions.
    """
    input_frame = prepare_prediction_input(game_attributes)

    prediction = float(model.predict(input_frame)[0])

    if not math.isfinite(prediction):
        raise ValueError("The model returned a non-finite prediction.")

    return prediction


# ============================================================
# 4. DATA PREPARATION HELPERS
# ============================================================

def normalize_category(value: Any) -> Any:
    """Normalize categorical fields while preserving missing values."""
    if pd.isna(value):
        return np.nan

    normalized = str(value).strip()

    if not normalized:
        return np.nan

    return normalized


def calculate_metrics(
    actual: pd.Series | np.ndarray,
    predicted: np.ndarray,
) -> dict[str, float]:
    """Calculate standard regression evaluation metrics."""

    actual_array = np.asarray(actual, dtype=float)
    predicted_array = np.asarray(predicted, dtype=float)

    mae = mean_absolute_error(actual_array, predicted_array)

    rmse = np.sqrt(
        mean_squared_error(actual_array, predicted_array)
    )

    r2 = r2_score(actual_array, predicted_array)

    return {
        "MAE": float(mae),
        "RMSE": float(rmse),
        "R2": float(r2),
    }


# ============================================================
# 5. VISUALIZATION FUNCTIONS
# ============================================================

def save_ml_visualizations(
    y_test: pd.Series,
    random_forest_predictions: np.ndarray,
    feature_importance: pd.DataFrame,
    comparison: pd.DataFrame,
) -> list[Path]:
    """Generate and save all four ML visualizations."""

    saved_paths = []

    actual = np.asarray(y_test, dtype=float)
    predicted = np.asarray(
        random_forest_predictions,
        dtype=float,
    )

    # --------------------------------------------------------
    # Chart 1: Actual vs Predicted
    # log1p makes the long-tailed sales distribution easier
    # to inspect visually. Evaluation metrics remain on the
    # original sales scale.
    # --------------------------------------------------------

    actual_log = np.log1p(np.clip(actual, 0, None))
    predicted_log = np.log1p(np.clip(predicted, 0, None))

    fig, ax = plt.subplots(figsize=(9, 7))

    ax.scatter(
        actual_log,
        predicted_log,
        alpha=0.35,
        s=22,
    )

    axis_max = max(
        float(actual_log.max()),
        float(predicted_log.max()),
    )

    ax.plot(
        [0, axis_max],
        [0, axis_max],
        linestyle="--",
        linewidth=2,
        label="Perfect prediction",
    )

    ax.set_title(
        "Actual vs Predicted Global Sales\n(log1p scale)"
    )
    ax.set_xlabel("Actual log1p(Global Sales in millions)")
    ax.set_ylabel("Predicted log1p(Global Sales in millions)")
    ax.legend()

    fig.tight_layout()

    path = ML_FIGURES_DIR / "01_actual_vs_predicted.png"
    fig.savefig(path, dpi=300, bbox_inches="tight")
    plt.close(fig)
    saved_paths.append(path)

    # --------------------------------------------------------
    # Chart 2: Residual Distribution
    #
    # Residual = actual - predicted.
    # For visibility, the chart displays the central 98%
    # of residuals. Metrics still use every test observation.
    # --------------------------------------------------------

    residuals = actual - predicted

    lower_limit, upper_limit = np.quantile(
        residuals,
        [0.01, 0.99],
    )

    central_residuals = residuals[
        (residuals >= lower_limit)
        & (residuals <= upper_limit)
    ]

    fig, ax = plt.subplots(figsize=(9, 6))

    sns.histplot(
        central_residuals,
        bins=50,
        kde=True,
        ax=ax,
    )

    ax.axvline(
        0,
        color="black",
        linestyle="--",
        linewidth=1.5,
        label="Zero error",
    )

    ax.set_title(
        "Residual Distribution (Central 98% of Test Errors)"
    )
    ax.set_xlabel("Residual: Actual - Predicted (millions)")
    ax.set_ylabel("Number of test observations")
    ax.legend()

    fig.tight_layout()

    path = ML_FIGURES_DIR / "02_residual_distribution.png"
    fig.savefig(path, dpi=300, bbox_inches="tight")
    plt.close(fig)
    saved_paths.append(path)

    # --------------------------------------------------------
    # Chart 3: Feature Importance
    # --------------------------------------------------------

    top_features = feature_importance.head(20).copy()
    top_features = top_features.sort_values(
        "Importance",
        ascending=True,
    )

    fig, ax = plt.subplots(figsize=(11, 8))

    sns.barplot(
        data=top_features,
        x="Importance",
        y="Feature",
        ax=ax,
    )

    ax.set_title("Random Forest — Top 20 Feature Importances")
    ax.set_xlabel("Feature importance")
    ax.set_ylabel("Encoded model feature")

    fig.tight_layout()

    path = ML_FIGURES_DIR / "03_feature_importance.png"
    fig.savefig(path, dpi=300, bbox_inches="tight")
    plt.close(fig)
    saved_paths.append(path)

    # --------------------------------------------------------
    # Chart 4: Model Performance Comparison
    #
    # Separate axes are used because R² has a different
    # interpretation and can be negative.
    # --------------------------------------------------------

    fig, axes = plt.subplots(1, 3, figsize=(17, 5))

    metrics_to_plot = ["MAE", "RMSE", "R2"]

    for ax, metric in zip(axes, metrics_to_plot):
        sns.barplot(
            data=comparison,
            x="Model",
            y=metric,
            ax=ax,
        )

        ax.set_title(metric)
        ax.set_xlabel("")
        ax.set_ylabel(
            "Score (millions)" if metric != "R2" else "R² score"
        )
        ax.tick_params(axis="x", rotation=12)

        if metric == "R2":
            ax.axhline(
                0,
                color="black",
                linestyle="--",
                linewidth=1,
            )

        for bar in ax.patches:
            height = bar.get_height()

            if not np.isfinite(height):
                continue

            offset = 3 if height >= 0 else -12

            ax.annotate(
                f"{height:.3f}",
                (
                    bar.get_x() + bar.get_width() / 2,
                    height,
                ),
                xytext=(0, offset),
                textcoords="offset points",
                ha="center",
                va="bottom" if height >= 0 else "top",
                fontsize=9,
            )

    fig.suptitle(
        "Dummy Baseline vs Random Forest — Test Performance",
        fontsize=14,
    )

    fig.tight_layout()

    path = ML_FIGURES_DIR / "04_model_performance_comparison.png"
    fig.savefig(path, dpi=300, bbox_inches="tight")
    plt.close(fig)
    saved_paths.append(path)

    return saved_paths


# ============================================================
# 6. MARKDOWN FINDINGS REPORT
# ============================================================

def create_findings_report(
    original_rows: int,
    usable_rows: int,
    dropped_target_rows: int,
    train_rows: int,
    test_rows: int,
    train_title_count: int,
    test_title_count: int,
    target_skewness: float,
    missing_values: dict[str, int],
    metrics: dict[str, dict[str, float]],
    feature_importance: pd.DataFrame,
) -> None:
    """Create a detailed Markdown report using actual results."""

    baseline = metrics["DummyRegressor_Median"]
    forest = metrics["RandomForestRegressor"]

    mae_change = baseline["MAE"] - forest["MAE"]

    if baseline["MAE"] > 0:
        improvement_percentage = (
            mae_change / baseline["MAE"]
        ) * 100
    else:
        improvement_percentage = 0.0

    if mae_change > 0:
        comparison_text = (
            f"Random Forest reduced test MAE by "
            f"{mae_change:.4f} million "
            f"({improvement_percentage:.2f}%) compared with "
            f"the median baseline."
        )
    elif mae_change < 0:
        comparison_text = (
            f"Random Forest had a test MAE "
            f"{abs(mae_change):.4f} million higher than the "
            f"median baseline. The model did not improve on "
            f"the baseline under MAE."
        )
    else:
        comparison_text = (
            "Random Forest and the median baseline had equal "
            "test MAE."
        )

    top_rows = feature_importance.head(10)

    feature_table = "\n".join(
        f"| `{row.Feature}` | {row.Importance:.6f} |"
        for row in top_rows.itertuples(index=False)
    )

    missing_table = "\n".join(
        f"| `{feature}` | {count} |"
        for feature, count in missing_values.items()
    )

    report = f"""# GameScope — Machine Learning Findings

## 1. Objective

Estimate video game `Global_Sales` using pre-release game attributes.

Sales are expressed in millions, following the units in the source dataset.

## 2. Dataset

| Item | Result |
|---|---:|
| Rows loaded | {original_rows:,} |
| Rows used for training and evaluation | {usable_rows:,} |
| Rows excluded due to missing or invalid target | {dropped_target_rows:,} |
| Training rows | {train_rows:,} |
| Testing rows | {test_rows:,} |
| Unique game titles in training | {train_title_count:,} |
| Unique game titles in testing | {test_title_count:,} |
| Target skewness | {target_skewness:.4f} |

## 3. Selected Features

The model uses:

- `Platform`
- `Genre`
- `Year_of_Release`
- `Publisher`
- `Developer`

The `Name` field is used only for grouping records during the split.

## 4. Leakage Prevention

The following fields were excluded from the prediction features:

- Regional sales: `NA_Sales`, `EU_Sales`, `JP_Sales`, `Other_Sales`
- Target: `Global_Sales`
- Post-release information: `Critic_Score`, `Critic_Count`,
  `User_Score`, `User_Count`

The train/test split groups records by normalized game title.
Therefore, the same title cannot appear in both partitions.

Imputation and one-hot encoding are fitted within the
Random Forest pipeline using training data.

## 5. Missing Values Before Model Preprocessing

| Feature | Missing values |
|---|---:|
{missing_table}

Categorical missing values are handled using a constant
placeholder. Missing release years are imputed using the
training-set median.

## 6. Model Comparison

| Model | MAE | RMSE | R² |
|---|---:|---:|---:|
| DummyRegressor (median) | {baseline["MAE"]:.4f} | {baseline["RMSE"]:.4f} | {baseline["R2"]:.4f} |
| Random Forest | {forest["MAE"]:.4f} | {forest["RMSE"]:.4f} | {forest["R2"]:.4f} |

All metrics are calculated on the held-out test set.

### Metric explanations

- **MAE:** The average absolute difference between actual and
  predicted sales. Lower is better.
- **RMSE:** Similar to MAE, but penalizes large prediction errors
  more heavily. Lower is better.
- **R²:** Measures how much variation in test sales is explained
  by the model. A value closer to 1 is better. A negative value
  means the model performs worse than predicting the test-set
  mean for every observation.

### Baseline comparison

{comparison_text}

## 7. Target Distribution and Error Limitations

Target skewness calculated from the usable dataset is
**{target_skewness:.4f}**.

Video game sales are typically right-skewed: many games have
relatively low sales, while a smaller number of blockbuster
titles have very high sales.

This has several implications:

- Large commercial hits can contribute disproportionately
  to RMSE.
- MAE is easier to interpret as a typical absolute prediction
  error, but it can still hide errors for blockbuster titles.
- Overall metrics can look reasonable while predictions for
  individual games remain inaccurate.
- A Random Forest generally does not extrapolate well beyond
  patterns observed in its training data.

The residual chart displays the central 98% of errors for
readability. The reported metrics use the full test set.

## 8. Feature Importance

The following are the ten most important transformed model
features:

| Feature | Importance |
|---|---:|
{feature_table}

Feature importance describes how the trained forest used
features to reduce prediction error. It does not demonstrate
causation or prove that changing a feature would change sales.

## 9. Model Limitations

1. **Limited release information:** The model only uses five
   attributes. Marketing expenditure, price, pre-orders,
   franchise recognition and release timing are unavailable.
2. **Publisher and developer availability:** These details may
   not be known or confirmed before release for every game.
   Missing values are imputed rather than inferred.
3. **Historical market conditions:** The dataset is historical.
   Platform popularity and buying behavior can change over time.
4. **Unpredictable hits:** A small number of unusually successful
   titles are difficult to predict from basic metadata.
5. **Evaluation scope:** Grouping by title prevents title overlap,
   but this split is not a time-based test of future market
   conditions.

## 10. Saved Model

The trained Random Forest and its preprocessing steps are saved
together in:

`models/random_forest_sales_pipeline.joblib`

The expected prediction fields are:

`Platform`, `Genre`, `Year_of_Release`, `Publisher`, `Developer`

The reusable `predict_global_sales()` function in
`scripts/train_model.py` can be imported by a future FastAPI
backend.

## 11. Generated Visualizations

- `ml_figures/01_actual_vs_predicted.png`
- `ml_figures/02_residual_distribution.png`
- `ml_figures/03_feature_importance.png`
- `ml_figures/04_model_performance_comparison.png`

## 12. Conclusion

This phase establishes a reproducible regression workflow,
compares Random Forest against a median baseline, evaluates
performance on unseen game titles, and saves a reusable
prediction pipeline.

Model suitability should be judged from the test metrics and
the baseline comparison rather than assuming that a more
complex model is automatically better.
"""

    FINDINGS_PATH.write_text(report, encoding="utf-8")


# ============================================================
# 7. MAIN MACHINE LEARNING WORKFLOW
# ============================================================

def main() -> None:

    print("\n" + "=" * 65)
    print("GAMESCOPE — STEP 4: MACHINE LEARNING")
    print("=" * 65)

    # --------------------------------------------------------
    # Create output directories
    # --------------------------------------------------------

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    ML_FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    ML_TABLES_DIR.mkdir(parents=True, exist_ok=True)

    # --------------------------------------------------------
    # Load dataset
    # --------------------------------------------------------

    print("\n[1/9] Loading cleaned dataset...")

    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Cleaned dataset not found: {DATA_PATH}"
        )

    raw_data = pd.read_csv(
        DATA_PATH,
        low_memory=False,
    )

    verify(
        not raw_data.empty,
        "Cleaned dataset successfully loaded and is not empty.",
    )

    original_rows = len(raw_data)

    print(f"Dataset shape: {raw_data.shape}")
    print("\nColumn data types:")
    print(raw_data.dtypes.to_string())

    print("\nMissing values in source data:")
    print(
        raw_data.isna()
        .sum()
        .sort_values(ascending=False)
        .to_string()
    )

    # --------------------------------------------------------
    # Validate required fields
    # --------------------------------------------------------

    print("\n[2/9] Validating model features...")

    required_columns = (
        ["Name", TARGET] + FEATURE_COLUMNS
    )

    missing_columns = [
        column
        for column in required_columns
        if column not in raw_data.columns
    ]

    verify(
        not missing_columns,
        "All required target, grouping and feature columns are available.",
    )

    forbidden_selected = (
        set(FEATURE_COLUMNS) & FORBIDDEN_FEATURES
    )

    verify(
        TARGET not in FEATURE_COLUMNS
        and not forbidden_selected,
        "No forbidden target, sales or post-release fields are selected.",
    )

    verify(
        len(FEATURE_COLUMNS) == len(set(FEATURE_COLUMNS)),
        "Selected feature names are unique.",
    )

    # --------------------------------------------------------
    # Remove rows without a usable target
    # --------------------------------------------------------

    data = raw_data.copy()

    numeric_target = pd.to_numeric(
        data[TARGET],
        errors="coerce",
    )

    valid_target_mask = (
        numeric_target.notna()
        & np.isfinite(numeric_target.to_numpy(dtype=float))
    )

    dropped_target_rows = int((~valid_target_mask).sum())

    data = data.loc[valid_target_mask].copy()

    data[TARGET] = numeric_target.loc[
        valid_target_mask
    ].astype(float)

    verify(
        not data[TARGET].isna().any(),
        "No missing or invalid target values remain.",
    )

    verify(
        (data[TARGET] >= 0).all(),
        "All target sales values are non-negative.",
    )

    if len(data) < 20:
        raise ValueError(
            "Too few usable records for a meaningful train/test split."
        )

    # --------------------------------------------------------
    # Validate game titles for grouped split
    # --------------------------------------------------------

    normalized_names = (
        data["Name"]
        .astype("string")
        .str.strip()
    )

    if normalized_names.isna().any() or normalized_names.eq("").any():
        raise ValueError(
            "The Name column contains missing or blank titles. "
            "A reliable title-grouped split cannot be performed."
        )

    groups = (
        normalized_names
        .str.lower()
        .astype(str)
        .reset_index(drop=True)
    )

    # --------------------------------------------------------
    # Prepare the model feature matrix
    # --------------------------------------------------------

    X = data[FEATURE_COLUMNS].copy().reset_index(drop=True)
    y = data[TARGET].copy().reset_index(drop=True)

    for column in CATEGORICAL_FEATURES:
        X[column] = (
            X[column]
            .map(normalize_category)
            .astype("object")
        )

    for column in NUMERIC_FEATURES:
        X[column] = pd.to_numeric(
            X[column],
            errors="coerce",
        )

        X[column] = X[column].replace(
            [np.inf, -np.inf],
            np.nan,
        )

    missing_values_before_preprocessing = {
        column: int(X[column].isna().sum())
        for column in FEATURE_COLUMNS
    }

    verify(
        list(X.columns) == FEATURE_COLUMNS,
        "Feature matrix contains exactly the approved feature schema.",
    )

    # --------------------------------------------------------
    # Group-based train/test split
    # --------------------------------------------------------

    print("\n[3/9] Splitting records by game title...")

    splitter = GroupShuffleSplit(
        n_splits=1,
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
    )

    train_indices, test_indices = next(
        splitter.split(X, y, groups=groups)
    )

    X_train = X.iloc[train_indices].copy()
    X_test = X.iloc[test_indices].copy()

    y_train = y.iloc[train_indices].copy()
    y_test = y.iloc[test_indices].copy()

    train_groups = set(groups.iloc[train_indices].unique())
    test_groups = set(groups.iloc[test_indices].unique())

    overlap = train_groups.intersection(test_groups)

    verify(
        len(train_groups) > 0 and len(test_groups) > 0,
        "Training and testing partitions both contain game titles.",
    )

    verify(
        len(overlap) == 0,
        "No game title appears in both training and testing data.",
    )

    verify(
        len(train_indices) + len(test_indices) == len(data),
        "Every usable dataset record is assigned to one partition.",
    )

    print(f"Training records: {len(X_train):,}")
    print(f"Testing records:  {len(X_test):,}")
    print(f"Training titles:  {len(train_groups):,}")
    print(f"Testing titles:   {len(test_groups):,}")

    # --------------------------------------------------------
    # Build preprocessing pipeline
    # --------------------------------------------------------

    print("\n[4/9] Building preprocessing and model pipelines...")

    numeric_pipeline = Pipeline(
        steps=[
            (
                "imputer",
                SimpleImputer(
                    strategy="median",
                    keep_empty_features=True,
                ),
            ),
        ]
    )

    categorical_pipeline = Pipeline(
        steps=[
            (
                "imputer",
                SimpleImputer(
                    strategy="constant",
                    fill_value="Unknown",
                    keep_empty_features=True,
                ),
            ),
            (
                "onehot",
                OneHotEncoder(
                    handle_unknown="ignore",
                ),
            ),
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "numeric",
                numeric_pipeline,
                NUMERIC_FEATURES,
            ),
            (
                "categorical",
                categorical_pipeline,
                CATEGORICAL_FEATURES,
            ),
        ],
        remainder="drop",
    )

    random_forest_pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "regressor",
                RandomForestRegressor(
                    n_estimators=300,
                    max_depth=24,
                    min_samples_split=4,
                    min_samples_leaf=2,
                    max_features="sqrt",
                    random_state=RANDOM_STATE,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    # --------------------------------------------------------
    # Train baseline
    # --------------------------------------------------------

    print("\n[5/9] Training DummyRegressor baseline...")

    baseline_model = DummyRegressor(
        strategy="median",
    )

    baseline_model.fit(
        X_train,
        y_train,
    )

    baseline_predictions = baseline_model.predict(X_test)

    verify(
        len(baseline_predictions) == len(y_test),
        "Baseline model generated predictions for the test set.",
    )

    # --------------------------------------------------------
    # Train Random Forest
    # --------------------------------------------------------

    print("\n[6/9] Training Random Forest model...")

    random_forest_pipeline.fit(
        X_train,
        y_train,
    )

    random_forest_predictions = (
        random_forest_pipeline.predict(X_test)
    )

    verify(
        len(random_forest_predictions) == len(y_test),
        "Random Forest generated predictions for the test set.",
    )

    verify(
        np.isfinite(random_forest_predictions).all(),
        "Random Forest predictions contain only finite values.",
    )

    # --------------------------------------------------------
    # Evaluate models
    # --------------------------------------------------------

    baseline_metrics = calculate_metrics(
        y_test,
        baseline_predictions,
    )

    forest_metrics = calculate_metrics(
        y_test,
        random_forest_predictions,
    )

    metrics = {
        "DummyRegressor_Median": baseline_metrics,
        "RandomForestRegressor": forest_metrics,
    }

    verify(
        all(
            np.isfinite(value)
            for model_metrics in metrics.values()
            for value in model_metrics.values()
        ),
        "MAE, RMSE and R² are finite for both models.",
    )

    comparison = pd.DataFrame(
        [
            {
                "Model": "DummyRegressor (Median)",
                **baseline_metrics,
            },
            {
                "Model": "Random Forest",
                **forest_metrics,
            },
        ]
    )

    print("\nTest-set model comparison:")
    print(
        comparison.to_string(
            index=False,
            formatters={
                "MAE": "{:.4f}".format,
                "RMSE": "{:.4f}".format,
                "R2": "{:.4f}".format,
            },
        )
    )

    # --------------------------------------------------------
    # Feature importance
    # --------------------------------------------------------

    print("\n[7/9] Extracting feature importance...")

    fitted_preprocessor = (
        random_forest_pipeline.named_steps["preprocessor"]
    )

    fitted_forest = (
        random_forest_pipeline.named_steps["regressor"]
    )

    transformed_feature_names = (
        fitted_preprocessor.get_feature_names_out()
    )

    importances = fitted_forest.feature_importances_

    if len(transformed_feature_names) != len(importances):
        raise RuntimeError(
            "Feature name and feature importance counts do not match."
        )

    feature_importance = pd.DataFrame(
        {
            "Feature": transformed_feature_names,
            "Importance": importances,
        }
    ).sort_values(
        "Importance",
        ascending=False,
    ).reset_index(drop=True)

    verify(
        not feature_importance.empty
        and np.isfinite(feature_importance["Importance"]).all(),
        "Feature importance values generated successfully.",
    )

    # --------------------------------------------------------
    # Save metrics and comparison
    # --------------------------------------------------------

    target_skewness = float(y.skew())

    if not math.isfinite(target_skewness):
        target_skewness = 0.0

    metrics_payload = {
        "project": "GameScope",
        "analysis": "Machine Learning - Global Sales Regression",
        "target_variable": TARGET,
        "target_unit": "millions, as provided by the dataset",
        "dataset": {
            "source_file": str(DATA_PATH),
            "rows_loaded": int(original_rows),
            "usable_rows": int(len(data)),
            "rows_dropped_due_to_missing_or_invalid_target": int(
                dropped_target_rows
            ),
            "target_skewness": target_skewness,
        },
        "split": {
            "strategy": "GroupShuffleSplit using normalized game Name",
            "requested_test_size": TEST_SIZE,
            "random_state": RANDOM_STATE,
            "training_rows": int(len(train_indices)),
            "testing_rows": int(len(test_indices)),
            "training_unique_titles": int(len(train_groups)),
            "testing_unique_titles": int(len(test_groups)),
            "title_overlap": int(len(overlap)),
        },
        "features": FEATURE_COLUMNS,
        "excluded_features": sorted(FORBIDDEN_FEATURES),
        "missing_values_before_preprocessing": (
            missing_values_before_preprocessing
        ),
        "models": metrics,
    }

    METRICS_PATH.write_text(
        json.dumps(
            metrics_payload,
            indent=4,
            allow_nan=False,
        ),
        encoding="utf-8",
    )

    comparison.to_csv(
        COMPARISON_PATH,
        index=False,
    )

    feature_importance.to_csv(
        IMPORTANCE_PATH,
        index=False,
    )

    # --------------------------------------------------------
    # Save predictions for the full test partition
    # --------------------------------------------------------

    prediction_output = data.iloc[
        test_indices
    ][
        [
            "Name",
            "Platform",
            "Genre",
            "Year_of_Release",
            TARGET,
        ]
    ].copy()

    prediction_output["Baseline_Predicted_Global_Sales"] = (
        baseline_predictions
    )

    prediction_output["RandomForest_Predicted_Global_Sales"] = (
        random_forest_predictions
    )

    prediction_output["RandomForest_Residual"] = (
        y_test.to_numpy() - random_forest_predictions
    )

    prediction_output.to_csv(
        PREDICTIONS_PATH,
        index=False,
    )

    # --------------------------------------------------------
    # Save feature importance, metrics and model metadata
    # --------------------------------------------------------

    print("\n[8/9] Saving model and ML outputs...")

    joblib.dump(
        random_forest_pipeline,
        MODEL_PATH,
        compress=3,
    )

    feature_schema = {
        "Platform": {
            "type": ["string", "null"],
            "nullable": True,
            "description": "Game platform, for example PS4 or Wii.",
        },
        "Genre": {
            "type": ["string", "null"],
            "nullable": True,
            "description": "Game genre.",
        },
        "Year_of_Release": {
            "type": ["number", "null"],
            "nullable": True,
            "description": "Game release year.",
        },
        "Publisher": {
            "type": ["string", "null"],
            "nullable": True,
            "description": "Game publisher.",
        },
        "Developer": {
            "type": ["string", "null"],
            "nullable": True,
            "description": "Game developer.",
        },
    }

    metadata = {
        "project": "GameScope",
        "model_type": "RandomForestRegressor",
        "model_file": MODEL_PATH.name,
        "target": TARGET,
        "target_unit": "millions, as provided by the dataset",
        "feature_names": FEATURE_COLUMNS,
        "input_schema": {
            "type": "object",
            "required": FEATURE_COLUMNS,
            "additionalProperties": False,
            "properties": feature_schema,
        },
        "preprocessing": {
            "numeric": "Median imputation",
            "categorical": (
                "Constant Unknown imputation followed by "
                "OneHotEncoder(handle_unknown='ignore')"
            ),
        },
        "random_state": RANDOM_STATE,
        "python_version": sys.version.split()[0],
        "scikit_learn_version": sklearn.__version__,
        "joblib_version": joblib.__version__,
    }

    METADATA_PATH.write_text(
        json.dumps(
            metadata,
            indent=4,
        ),
        encoding="utf-8",
    )

    # --------------------------------------------------------
    # Generate visualizations
    # --------------------------------------------------------

    saved_figures = save_ml_visualizations(
        y_test=y_test,
        random_forest_predictions=random_forest_predictions,
        feature_importance=feature_importance,
        comparison=comparison,
    )

    # --------------------------------------------------------
    # Generate findings report
    # --------------------------------------------------------

    create_findings_report(
        original_rows=original_rows,
        usable_rows=len(data),
        dropped_target_rows=dropped_target_rows,
        train_rows=len(train_indices),
        test_rows=len(test_indices),
        train_title_count=len(train_groups),
        test_title_count=len(test_groups),
        target_skewness=target_skewness,
        missing_values=missing_values_before_preprocessing,
        metrics=metrics,
        feature_importance=feature_importance,
    )

    # --------------------------------------------------------
    # Verify generated files
    # --------------------------------------------------------

    verify(
        all(path.exists() and path.stat().st_size > 0
            for path in saved_figures)
        and len(saved_figures) == 4,
        "All four ML visualizations were saved successfully.",
    )

    verify(
        MODEL_PATH.exists() and MODEL_PATH.stat().st_size > 0,
        "Random Forest pipeline saved successfully using Joblib.",
    )

    verify(
        METRICS_PATH.exists() and METRICS_PATH.stat().st_size > 0,
        "ML metrics JSON generated successfully.",
    )

    verify(
        METADATA_PATH.exists() and METADATA_PATH.stat().st_size > 0,
        "Model metadata and expected input schema generated.",
    )

    verify(
        COMPARISON_PATH.exists()
        and IMPORTANCE_PATH.exists()
        and PREDICTIONS_PATH.exists(),
        "All three ML CSV reports were generated.",
    )

    verify(
        FINDINGS_PATH.exists() and FINDINGS_PATH.stat().st_size > 0,
        "ML findings Markdown report generated successfully.",
    )

    # --------------------------------------------------------
    # Reload model and test reusable prediction function
    # --------------------------------------------------------

    print("\n[9/9] Reloading model and testing prediction function...")

    reloaded_model = load_saved_model(MODEL_PATH)

    sample_attributes = X_test.iloc[0].to_dict()

    sample_prediction = predict_global_sales(
        reloaded_model,
        sample_attributes,
    )

    verify(
        math.isfinite(sample_prediction),
        "Saved model reloaded and produced a valid test prediction.",
    )

    # Confirm the saved pipeline itself can predict a DataFrame.
    direct_prediction = reloaded_model.predict(
        X_test.iloc[[0]]
    )[0]

    verify(
        math.isfinite(float(direct_prediction)),
        "Reloaded pipeline accepts the expected feature DataFrame.",
    )

    # --------------------------------------------------------
    # Final summary
    # --------------------------------------------------------

    print("\n" + "=" * 65)
    print("GAMESCOPE MACHINE LEARNING — COMPLETED")
    print("=" * 65)

    print(f"\nTotal successful verification checks: {VERIFICATION_COUNT}")

    print("\nSaved model:")
    print(MODEL_PATH)

    print("\nSaved reports:")
    print(METRICS_PATH)
    print(FINDINGS_PATH)

    print("\nSaved ML figures:")
    for path in saved_figures:
        print(f" - {path.relative_to(PROJECT_DIR)}")

    print("\nSaved ML tables:")
    print(f" - {COMPARISON_PATH.relative_to(PROJECT_DIR)}")
    print(f" - {IMPORTANCE_PATH.relative_to(PROJECT_DIR)}")
    print(f" - {PREDICTIONS_PATH.relative_to(PROJECT_DIR)}")

    print("\nSaved model metadata:")
    print(METADATA_PATH)

    print(
        "\nExample prediction using a reloaded model: "
        f"{sample_prediction:.4f} million"
    )

    print("\nStep 4 completed successfully.")


# ============================================================
# 8. SCRIPT ENTRY POINT
# ============================================================

if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("\n" + "!" * 65)
        print("GAMESCOPE MACHINE LEARNING FAILED")
        print("!" * 65)
        print(f"Error: {error}")
        raise
