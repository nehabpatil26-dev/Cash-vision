import os
import joblib
import pandas as pd
import numpy as np

from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import r2_score, mean_absolute_error

# -----------------------------
# PATHS
# -----------------------------
BASE_DIR = os.path.dirname(__file__)
DATASET_PATH = os.path.normpath(os.path.join(BASE_DIR, "..", "dataset", "preprocessed_atm_data_v2.csv"))
MODEL_DIR = os.path.normpath(os.path.join(BASE_DIR, "..", "models"))

# -----------------------------
# FEATURES (keep simple first)
# -----------------------------
FEATURES = [
    "lag_7_avg",
    "lag_30_avg",
    "is_weekend",
    "is_holiday",
    "is_admission_season",
    "month",
    "is_salary",
]

TARGET = "cash_withdrawn"


def _load_dataset():
    df = pd.read_csv(DATASET_PATH)
    df.columns = [c.strip().lower() for c in df.columns]
    df["date"] = pd.to_datetime(df["date"])
    return df.sort_values(["atm_id", "date"]).reset_index(drop=True)


def train_and_evaluate(min_rows=100, test_ratio=0.2):
    """Train one model per ATM and return metrics."""

    os.makedirs(MODEL_DIR, exist_ok=True)
    df = _load_dataset()

    results = []

    for atm_id, atm_df in df.groupby("atm_id"):
        print(f"\nTraining model for ATM: {atm_id}")

        missing_cols = set(FEATURES + [TARGET]) - set(atm_df.columns)
        if missing_cols:
            raise ValueError(f"Dataset is missing required columns: {sorted(missing_cols)}")

        atm_df = atm_df.dropna(subset=FEATURES + [TARGET]).reset_index(drop=True)

        if len(atm_df) < min_rows:
            print(f"Skipped {atm_id} (not enough data: {len(atm_df)} rows)")
            continue

        X = atm_df[FEATURES]
        y = atm_df[TARGET]

        split = max(1, int(len(atm_df) * (1 - test_ratio)))
        split = min(split, len(atm_df) - 1)  # ensure test set not empty

        X_train, X_test = X.iloc[:split], X.iloc[split:]
        y_train, y_test = y.iloc[:split], y.iloc[split:]

        model = HistGradientBoostingRegressor(
            max_depth=7,
            max_iter=250,
            learning_rate=0.06,
            min_samples_leaf=20,
            l2_regularization=0.2,
            random_state=42,
        )

        model.fit(X_train, y_train)

        train_pred = model.predict(X_train)
        test_pred = model.predict(X_test)

        train_r2 = r2_score(y_train, train_pred)
        test_r2 = r2_score(y_test, test_pred)

        train_mae = mean_absolute_error(y_train, train_pred)
        test_mae = mean_absolute_error(y_test, test_pred)

        model_path = os.path.join(MODEL_DIR, f"model_{atm_id}.pkl")
        joblib.dump(model, model_path)

        results.append({
            "atm_id": atm_id,
            "train_r2": round(train_r2, 3),
            "test_r2": round(test_r2, 3),
            "train_mae": round(train_mae, 3),
            "test_mae": round(test_mae, 3),
            "model_path": model_path,
        })

        print(f"   Train R²: {train_r2:.3f} | Test R²: {test_r2:.3f}")

    results_df = pd.DataFrame(results)
    summary_path = os.path.join(MODEL_DIR, "per_atm_results.csv")
    results_df.to_csv(summary_path, index=False)

    return {
        "results": results,
        "summary_path": summary_path,
    }


if __name__ == "__main__":
    output = train_and_evaluate()
    print("\nTRAINING SUMMARY")
    print(pd.DataFrame(output["results"]))
    print(f"Results saved to: {output['summary_path']}")