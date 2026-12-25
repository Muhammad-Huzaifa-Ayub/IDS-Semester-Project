# GameScope — Machine Learning Findings

## 1. Objective

Estimate video game `Global_Sales` using pre-release game attributes.

Sales are expressed in millions, following the units in the source dataset.

## 2. Dataset

| Item | Result |
|---|---:|
| Rows loaded | 16,717 |
| Rows used for training and evaluation | 16,717 |
| Rows excluded due to missing or invalid target | 0 |
| Training rows | 13,405 |
| Testing rows | 3,312 |
| Unique game titles in training | 9,249 |
| Unique game titles in testing | 2,313 |
| Target skewness | 17.3794 |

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
| `Platform` | 0 |
| `Genre` | 0 |
| `Year_of_Release` | 269 |
| `Publisher` | 0 |
| `Developer` | 0 |

Categorical missing values are handled using a constant
placeholder. Missing release years are imputed using the
training-set median.

## 6. Model Comparison

| Model | MAE | RMSE | R² |
|---|---:|---:|---:|
| DummyRegressor (median) | 0.4777 | 1.5316 | -0.0648 |
| Random Forest | 0.5247 | 1.3832 | 0.1316 |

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

Random Forest had a test MAE 0.0469 million higher than the median baseline. The model did not improve on the baseline under MAE.

## 7. Target Distribution and Error Limitations

Target skewness calculated from the usable dataset is
**17.3794**.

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
| `categorical__Publisher_Nintendo` | 0.194022 |
| `categorical__Developer_Nintendo` | 0.173379 |
| `numeric__Year_of_Release` | 0.090864 |
| `categorical__Developer_Rockstar North` | 0.069287 |
| `categorical__Developer_Polyphony Digital` | 0.034158 |
| `categorical__Platform_GB` | 0.028176 |
| `categorical__Platform_Wii` | 0.025459 |
| `categorical__Genre_Sports` | 0.022664 |
| `categorical__Developer_Infinity Ward` | 0.018764 |
| `categorical__Developer_Bethesda Game Studios` | 0.012226 |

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
