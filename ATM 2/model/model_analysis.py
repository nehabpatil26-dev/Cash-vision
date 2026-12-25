import os
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score

# --------------------------------------------------
# SAFE MAPE
# --------------------------------------------------
def safe_mape(y_true, y_pred):
    mask = y_true > 0
    if mask.sum() == 0:
        return np.nan
    return np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask]))


def analyze_models_per_atm():
    base_dir = os.path.dirname(__file__)
    model_dir = os.path.normpath(os.path.join(base_dir, "..", "models"))

    dataset_path = os.path.normpath(
        os.path.join(base_dir, "..", "dataset", "preprocessed_atm_data_v2.csv")
    )

    df = pd.read_csv(dataset_path)
    df.columns = [c.strip().lower() for c in df.columns]
    df["date"] = pd.to_datetime(df["date"])
    
    df = df.sort_values(["atm_id", "date"]).reset_index(drop=True)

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

    results = []

    # --------------------------------------------------
    # ATM WISE ANALYSIS
    # --------------------------------------------------
    for atm_id, atm_df in df.groupby("atm_id"):

        model_path = os.path.join(model_dir, f"model_{atm_id}.pkl")

        if not os.path.exists(model_path):
            print(f"⚠️ Model not found for {atm_id}, skipping...")
            continue

        model = joblib.load(model_path)

        missing_cols = set(FEATURES + [TARGET]) - set(atm_df.columns)
        if missing_cols:
            raise ValueError(f"Dataset is missing required columns: {sorted(missing_cols)}")

        atm_df = atm_df.dropna(subset=FEATURES + [TARGET]).reset_index(drop=True)

        if len(atm_df) < 100:
            print(f"⚠️ Not enough data for {atm_id}, skipping...")
            continue

        X = atm_df[FEATURES]
        y = atm_df[TARGET]

        split = int(len(atm_df) * 0.8)

        X_train, X_test = X.iloc[:split], X.iloc[split:]
        y_train, y_test = y.iloc[:split], y.iloc[split:]

        y_pred_train = np.clip(model.predict(X_train), 0, None)
        y_pred_test = np.clip(model.predict(X_test), 0, None)

        metrics = {
            "atm_id": atm_id,
            "train_r2": r2_score(y_train, y_pred_train),
            "test_r2": r2_score(y_test, y_pred_test),
            "train_mae": mean_absolute_error(y_train, y_pred_train),
            "test_mae": mean_absolute_error(y_test, y_pred_test),
            "train_mape": safe_mape(y_train.values, y_pred_train),
            "test_mape": safe_mape(y_test.values, y_pred_test),
        }

        results.append(metrics)

        print(
            f"{atm_id} | "
            f"Train R²: {metrics['train_r2']:.3f} | "
            f"Test R²: {metrics['test_r2']:.3f}"
        )

    return pd.DataFrame(results)


# Simple alias expected by Flask app
def analyze_model():
    return analyze_models_per_atm()


def main():
    results_df = analyze_models_per_atm()

    print("\n" + "=" * 80)
    print("ATM CASH DEMAND – PER ATM MODEL ANALYSIS")
    print("=" * 80)

    if results_df.empty:
        print("No models analyzed (none found in models directory).")
        return

    print(results_df)

    print("\nOVERALL SUMMARY:")
    print("-" * 80)
    print(f"Avg Train R² : {results_df['train_r2'].mean():.3f}")
    print(f"Avg Test  R² : {results_df['test_r2'].mean():.3f}")
    print(f"Avg Train MAE: {results_df['train_mae'].mean():.3f}")
    print(f"Avg Test  MAE: {results_df['test_mae'].mean():.3f}")

    # Save analysis
    output_path = os.path.join(os.path.dirname(__file__), "per_atm_model_analysis.csv")
    results_df.to_csv(output_path, index=False)

    print("\nAnalysis saved to:", output_path)
    print("=" * 80)


if __name__ == "__main__":
    main()