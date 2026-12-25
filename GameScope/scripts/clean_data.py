
import pandas as pd
import numpy as np
import json
from pathlib import Path
from datetime import datetime

# =====================================================
# 1. PROJECT CONFIGURATION
# =====================================================

ROOT = Path(__file__).resolve().parents[1]

RAW_DIR = ROOT / "data" / "raw"
PROCESSED_DIR = ROOT / "data" / "processed"

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

OUTPUT_FILE = PROCESSED_DIR / "cleaned_games.csv"
REPORT_FILE = PROCESSED_DIR / "cleaning_report.json"

# Find dataset
csv_files = list(RAW_DIR.glob("*.csv"))

if len(csv_files) != 1:
    raise FileNotFoundError(
        f"Expected exactly one CSV in {RAW_DIR}, "
        f"but found {len(csv_files)}."
    )

INPUT_FILE = csv_files[0]

# =====================================================
# 2. LOAD DATA
# =====================================================

print("\n========== LOADING DATASET ==========")

df = pd.read_csv(INPUT_FILE, low_memory=False)

df.columns = df.columns.str.strip()

original_rows = len(df)
original_columns = len(df.columns)

print("Dataset:", INPUT_FILE.name)
print("Original shape:", df.shape)

required_columns = [
    "Name",
    "Platform",
    "Genre",
    "Global_Sales"
]

missing_required = [
    col for col in required_columns
    if col not in df.columns
]

if missing_required:
    raise ValueError(
        f"Missing required columns: {missing_required}"
    )

# =====================================================
# 3. INITIAL DATA AUDIT
# =====================================================

print("\n========== INITIAL DATA AUDIT ==========")

missing_before = df.isnull().sum()

duplicates_before = int(df.duplicated().sum())

print("\nMissing values:")
print(missing_before)

print("\nDuplicate rows:", duplicates_before)

# =====================================================
# 4. CLEAN TEXT COLUMNS
# =====================================================

print("\n========== CLEANING TEXT ==========")

text_columns = [
    "Name",
    "Platform",
    "Genre",
    "Publisher",
    "Developer",
    "Rating"
]

for col in text_columns:

    if col in df.columns:

        df[col] = (
            df[col]
            .astype("string")
            .str.strip()
        )

        df[col] = df[col].replace("", pd.NA)

# Remove rows without game title
rows_before = len(df)

df = df.dropna(subset=["Name"]).copy()

missing_names_removed = rows_before - len(df)

# Fill missing categorical values
categorical_columns = [
    "Platform",
    "Genre",
    "Publisher",
    "Developer",
    "Rating"
]

for col in categorical_columns:

    if col in df.columns:
        df[col] = df[col].fillna("Unknown")

# =====================================================
# 5. REMOVE EXACT DUPLICATES
# =====================================================

print("\n========== REMOVING DUPLICATES ==========")

df = df.drop_duplicates().copy()

duplicates_removed = (
    duplicates_before -
    int(df.duplicated().sum())
)

print("Exact duplicates removed:", duplicates_removed)

# =====================================================
# 6. CONVERT NUMERIC COLUMNS
# =====================================================

print("\n========== NUMERIC CONVERSION ==========")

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

conversion_errors = {}

for col in numeric_columns:

    if col in df.columns:

        original_non_missing = df[col].notna()

        converted = pd.to_numeric(
            df[col],
            errors="coerce"
        )

        conversion_errors[col] = int(
            (original_non_missing & converted.isna()).sum()
        )

        df[col] = converted

# Replace infinite numeric values
for col in numeric_columns:

    if col in df.columns:

        df[col] = df[col].replace(
            [np.inf, -np.inf],
            np.nan
        )

# =====================================================
# 7. CLEAN RELEASE YEAR
# =====================================================

print("\n========== RELEASE YEAR VALIDATION ==========")

invalid_years = 0

if "Year_of_Release" in df.columns:

    year = df["Year_of_Release"]

    invalid_mask = (
        year.notna() &
        (
            (year < 1970) |
            (year > datetime.now().year) |
            ((year % 1) != 0)
        )
    )

    invalid_years = int(invalid_mask.sum())

    df.loc[
        invalid_mask,
        "Year_of_Release"
    ] = np.nan

    df["Year_of_Release"] = (
        df["Year_of_Release"].astype("Int64")
    )

print("Invalid release years:", invalid_years)

# =====================================================
# 8. CLEAN SALES VALUES
# =====================================================

print("\n========== SALES VALIDATION ==========")

sales_columns = [
    "NA_Sales",
    "EU_Sales",
    "JP_Sales",
    "Other_Sales",
    "Global_Sales"
]

invalid_sales = {}

for col in sales_columns:

    if col in df.columns:

        invalid_mask = df[col] < 0

        invalid_sales[col] = int(invalid_mask.sum())

        df.loc[
            invalid_mask,
            col
        ] = np.nan

# Global sales is our ML target.
# Records without it cannot be used for
# the regression training dataset.

rows_before_sales = len(df)

df = df.dropna(
    subset=["Global_Sales"]
).copy()

missing_global_sales_removed = (
    rows_before_sales - len(df)
)

# =====================================================
# 9. VALIDATE RATINGS
# =====================================================

print("\n========== RATING VALIDATION ==========")

invalid_ratings = {}

if "Critic_Score" in df.columns:

    mask = ~df["Critic_Score"].between(0, 100)

    invalid_ratings["Critic_Score"] = int(mask.sum())

    df.loc[mask, "Critic_Score"] = np.nan

if "User_Score" in df.columns:

    mask = ~df["User_Score"].between(0, 10)

    invalid_ratings["User_Score"] = int(mask.sum())

    df.loc[mask, "User_Score"] = np.nan

# =====================================================
# 10. VALIDATE REVIEW COUNTS
# =====================================================

count_columns = [
    "Critic_Count",
    "User_Count"
]

invalid_counts = {}

for col in count_columns:

    if col in df.columns:

        mask = df[col] < 0

        invalid_counts[col] = int(mask.sum())

        df.loc[mask, col] = np.nan

# =====================================================
# 11. FINAL DUPLICATE CHECK
# =====================================================

df = df.drop_duplicates().copy()

# Flag repeated game/platform combinations.
# Do not automatically remove them because
# different editions or records may exist.

key_columns = [
    col for col in ["Name", "Platform"]
    if col in df.columns
]

duplicate_combinations = int(
    df.duplicated(
        subset=key_columns,
        keep=False
    ).sum()
)

# =====================================================
# 12. FINAL DATA AUDIT
# =====================================================

print("\n========== FINAL DATA AUDIT ==========")

missing_after = df.isnull().sum()

print("Original rows:", original_rows)
print("Final rows:", len(df))

print("Rows removed:", original_rows - len(df))

print("\nFinal shape:", df.shape)

print("\nRemaining missing values:")
print(missing_after)

print("\nFinal data types:")
print(df.dtypes)

# =====================================================
# 13. SAVE CLEANED DATASET
# =====================================================

df.to_csv(
    OUTPUT_FILE,
    index=False
)

print("\nSaved cleaned dataset:", OUTPUT_FILE)

# =====================================================
# 14. AUTOMATED VERIFICATION
# =====================================================

print("\n========== AUTOMATED VERIFICATION ==========")

checks = {}

# Check 1: Required columns exist
checks["required_columns_exist"] = all(
    col in df.columns
    for col in required_columns
)

# Check 2: No missing game names
checks["no_missing_game_names"] = (
    df["Name"].notna().all()
)

# Check 3: No missing global sales
checks["no_missing_global_sales"] = (
    df["Global_Sales"].notna().all()
)

# Check 4: No negative sales
checks["no_negative_sales"] = all(
    (df[col].dropna() >= 0).all()
    for col in sales_columns
    if col in df.columns
)

# Check 5: No exact duplicate rows
checks["no_exact_duplicates"] = (
    not df.duplicated().any()
)

# Check 6: Numeric columns have numeric types
checks["numeric_columns_are_numeric"] = all(
    pd.api.types.is_numeric_dtype(df[col])
    for col in numeric_columns
    if col in df.columns
)

# Check 7: Categorical columns have no missing values
checks["categorical_columns_filled"] = all(
    df[col].notna().all()
    for col in categorical_columns
    if col in df.columns
)

# Check 8: Release years are valid
if "Year_of_Release" in df.columns:

    valid_years = df["Year_of_Release"].dropna()

    checks["valid_release_years"] = (
        valid_years.between(
            1970,
            datetime.now().year
        ).all()
        and
        (valid_years % 1 == 0).all()
    )
else:
    checks["valid_release_years"] = True

# Check 9: Critic scores are valid
if "Critic_Score" in df.columns:

    values = df["Critic_Score"].dropna()

    checks["valid_critic_scores"] = (
        values.between(0, 100).all()
    )
else:
    checks["valid_critic_scores"] = True

# Check 10: User scores are valid
if "User_Score" in df.columns:

    values = df["User_Score"].dropna()

    checks["valid_user_scores"] = (
        values.between(0, 10).all()
    )
else:
    checks["valid_user_scores"] = True

# Check 11: Review counts are non-negative
checks["valid_review_counts"] = all(
    (df[col].dropna() >= 0).all()
    for col in count_columns
    if col in df.columns
)

# Check 12: Dataset was saved and can be loaded
checks["file_saved_successfully"] = OUTPUT_FILE.exists()

reloaded_df = pd.read_csv(
    OUTPUT_FILE,
    low_memory=False
)

checks["saved_file_shape_matches"] = (
    reloaded_df.shape == df.shape
)

checks["saved_file_required_columns"] = all(
    col in reloaded_df.columns
    for col in required_columns
)

# Check 13: Reloaded file still has valid target
checks["saved_target_is_valid"] = (
    reloaded_df["Global_Sales"].notna().all()
    and
    np.isfinite(reloaded_df["Global_Sales"]).all()
    and
    (reloaded_df["Global_Sales"] >= 0).all()
)

# Display results
for name, result in checks.items():

    status = "PASS" if result else "FAIL"

    print(f"{name}: {status}")

# Overall verification
all_passed = all(checks.values())

print("\n==========================================")

if all_passed:
    print("ALL VERIFICATION CHECKS PASSED!")
else:
    print("SOME VERIFICATION CHECKS FAILED!")

print("==========================================")

# =====================================================
# 15. CREATE CLEANING REPORT
# =====================================================

report = {

    "dataset": INPUT_FILE.name,

    "original_rows": int(original_rows),

    "original_columns": int(original_columns),

    "final_rows": int(len(df)),

    "final_columns": int(len(df.columns)),

    "rows_removed": int(original_rows - len(df)),

    "duplicates_removed": int(duplicates_removed),

    "missing_names_removed": int(missing_names_removed),

    "missing_global_sales_removed":
        int(missing_global_sales_removed),

    "invalid_years_set_to_missing": int(invalid_years),

    "invalid_sales_set_to_missing": invalid_sales,

    "invalid_ratings_set_to_missing": invalid_ratings,

    "invalid_counts_set_to_missing": invalid_counts,

    "numeric_conversion_errors": conversion_errors,

    "duplicate_name_platform_records_flagged":
        duplicate_combinations,

    "missing_values_before": {
        str(k): int(v)
        for k, v in missing_before.items()
    },

    "missing_values_after": {
        str(k): int(v)
        for k, v in missing_after.items()
    },

    "verification_checks": {
        str(k): bool(v)
        for k, v in checks.items()
    },

    "all_checks_passed": bool(all_passed)

}

with open(REPORT_FILE, "w", encoding="utf-8") as file:

    json.dump(
        report,
        file,
        indent=4
    )

print("\nCleaning report saved:", REPORT_FILE)

print("\nSTEP 2 COMPLETED.")

