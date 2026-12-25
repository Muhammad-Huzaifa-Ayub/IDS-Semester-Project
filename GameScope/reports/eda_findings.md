
# GameScope - Exploratory Data Analysis Report

## 1. Project Overview

GameScope is a video game market intelligence project.
This report presents exploratory analysis of the
Video Game Sales with Ratings dataset.

## 2. Dataset Overview

| Metric | Result |
|---|---:|
| Dataset records | 16,717 |
| Unique game titles | 11,562 |
| Gaming platforms | 31 |
| Genres | 12 |
| Publishers | 579 |
| Total global sales | 8,917.880 million |

The dataset contains historical video game sales information
and selected rating information.

Each row is treated as a game-platform observation.

## 3. Global Sales Statistics

| Statistic | Value |
|---|---:|
| Total sales | 8917.880 million |
| Mean sales | 0.5335 million |
| Median sales | 0.1700 million |
| Maximum sales | 82.5300 million |
| Minimum sales | 0.0100 million |
| Sales skewness | 17.3794 |

### Interpretation

The mean and median should be examined together.
A large difference may indicate that a relatively small
number of highly successful games influence the average.

## 4. Key Analytical Findings

### Genre Analysis

The highest-selling genre by total recorded global sales
is **Action**, with
1745.270 million.

### Platform Analysis

The highest-selling platform in the dataset is
**PS2**, with
1255.640 million.

### Publisher Analysis

The leading publisher by total recorded global sales is
**Nintendo**, with
1788.810 million.

### Game Analysis

After aggregating records across platforms, the highest-selling
game title is **Wii Sports**, with
82.530 million.

### Regional Analysis

The region with the highest recorded sales is
**NA_Sales**.

### Annual Sales Analysis

The release year with the highest recorded annual sales is
**2008**, with
671.790 million.

## 5. Critic Scores and Sales

Number of records containing both critic scores and global sales:
8,137.

Spearman correlation between critic score and global sales:
0.3940146948314642.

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

