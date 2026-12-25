import os
import joblib
import pandas as pd
import numpy as np
from datetime import datetime

# -----------------------------
# PATHS
# -----------------------------
BASE_DIR = os.path.dirname(__file__)
MODEL_DIR = os.path.normpath(os.path.join(BASE_DIR, "..", "models"))
DATASET_PATH = os.path.normpath(os.path.join(BASE_DIR, "..", "dataset", "preprocessed_atm_data_v2.csv"))

# -----------------------------
# FEATURES (same as train)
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


def _load_model(atm_id):
    model_path = os.path.join(MODEL_DIR, f"model_{atm_id}.pkl")
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model not found for ATM: {atm_id}")
    return joblib.load(model_path)


def predict_demand(
    lag_1,
    day_of_week,
    is_holiday=0,
    atm_id="UNKNOWN",
    lag_7_avg=None,
    lag_30_avg=None,
    is_admission_season=0,
    month=None,
    is_salary=0,
):
    """Predict next-day cash demand for a single ATM."""

    # Fallbacks for optional fields
    lag_7_avg = lag_7_avg if lag_7_avg is not None else lag_1
    lag_30_avg = lag_30_avg if lag_30_avg is not None else lag_7_avg
    month = month if month is not None else datetime.utcnow().month
    is_weekend = 1 if int(day_of_week) in (5, 6) else 0

    feature_vector = np.array([
        float(lag_7_avg),
        float(lag_30_avg),
        int(is_weekend),
        int(is_holiday),
        int(is_admission_season),
        int(month),
        int(is_salary),
    ]).reshape(1, -1)

    model = _load_model(atm_id)
    pred = model.predict(feature_vector)[0]
    return float(max(pred, 0))


def predict_bulk(rows):
    """Predict for a list of dict rows with ATM features."""
    outputs = []
    for row in rows:
        atm_id = row.get("atm_id") or row.get("id") or "UNKNOWN"
        try:
            pred = predict_demand(
                lag_1=row.get("lag_1") or row.get("lag_7_avg") or 0,
                day_of_week=row.get("day_of_week") or datetime.utcnow().weekday(),
                is_holiday=row.get("is_holiday", 0),
                atm_id=atm_id,
                lag_7_avg=row.get("lag_7_avg"),
                lag_30_avg=row.get("lag_30_avg"),
                is_admission_season=row.get("is_admission_season", 0),
                month=row.get("month"),
                is_salary=row.get("is_salary", 0),
            )
        except Exception as exc:
            pred = None
            outputs.append({"atm_id": atm_id, "error": str(exc)})
            continue

        outputs.append({"atm_id": atm_id, "prediction": pred})
    return outputs


def predict_latest_from_dataset():
    """Use the latest row per ATM in the dataset to predict next-day demand."""
    df = _load_dataset()
    results = []

    for atm_id, atm_df in df.groupby("atm_id"):
        model_path = os.path.join(MODEL_DIR, f"model_{atm_id}.pkl")
        if not os.path.exists(model_path):
            continue

        atm_df = atm_df.dropna(subset=FEATURES)
        if atm_df.empty:
            continue

        latest_row = atm_df.iloc[-1]
        feature_vector = latest_row[FEATURES].values.reshape(1, -1)

        model = joblib.load(model_path)
        pred = float(max(model.predict(feature_vector)[0], 0))

        results.append({
            "atm_id": atm_id,
            "prediction": pred,
            "date": latest_row["date"].isoformat(),
        })

    return results


def _cli():
    atm_id = input("Enter ATM ID (e.g. ATM_AXIS_01): ").strip()
    df = _load_dataset()

    model_path = os.path.join(MODEL_DIR, f"model_{atm_id}.pkl")
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model not found for ATM: {atm_id}")

    atm_df = df[df["atm_id"] == atm_id].sort_values("date").reset_index(drop=True)

    missing_cols = set(FEATURES) - set(atm_df.columns)
    if missing_cols:
        raise ValueError(f"Dataset missing required columns: {sorted(missing_cols)}")

    atm_df = atm_df.dropna(subset=FEATURES)

    if atm_df.empty:
        raise ValueError("No valid data found for this ATM")

    latest_row = atm_df.iloc[-1]
    X_latest = latest_row[FEATURES].values.reshape(1, -1)

    model = joblib.load(model_path)
    prediction = float(max(model.predict(X_latest)[0], 0))

    print("\n" + "=" * 60)
    print("ATM CASH DEMAND PREDICTION")
    print("=" * 60)
    print(f"ATM ID           : {atm_id}")
    print(f"Prediction Value : {prediction:.4f}")
    print("=" * 60)


if __name__ == "__main__":
    _cli()