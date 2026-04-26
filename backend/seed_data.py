"""
seed_data.py — Run once to populate database and generate sample CSVs.

Usage:
    cd backend
    python seed_data.py
"""

import os
import sys
import uuid
import random
import math
import pandas as pd
import numpy as np
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

# ── Ensure we can import from services ────────────────────────────────────────
sys.path.insert(0, os.path.dirname(__file__))
from services.database import (
    init_db, SessionLocal,
    ClimateData, FarmerSurvey, ZonePerformance, GLMResult, DiagnosticTest, ARIMAXResult,
)

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)

CLIMATE_CSV = os.path.join(DATA_DIR, "climate_data.csv")
SURVEY_CSV  = os.path.join(DATA_DIR, "farmer_survey.csv")

random.seed(42)
np.random.seed(42)

# ── Zone climate parameters ────────────────────────────────────────────────────
ZONE_PARAMS = {
    "Zone I":   dict(rain_mu=812, rain_sd=110, temp_mu=22.0, spei_mu=0.5,  yield_mu=4.2, premium_mu=920,  payout_mu=315),
    "Zone II":  dict(rain_mu=621, rain_sd=130, temp_mu=24.5, spei_mu=0.1,  yield_mu=3.1, premium_mu=1080, payout_mu=745),
    "Zone III": dict(rain_mu=468, rain_sd=150, temp_mu=26.5, spei_mu=-0.4, yield_mu=2.1, premium_mu=1230, payout_mu=1587),
    "Zone IV":  dict(rain_mu=341, rain_sd=130, temp_mu=28.5, spei_mu=-0.9, yield_mu=1.3, premium_mu=1490, payout_mu=2816),
    "Zone V":   dict(rain_mu=224, rain_sd=100, temp_mu=30.5, spei_mu=-1.6, yield_mu=0.9, premium_mu=1820, payout_mu=4022),
}
CROPS = ["Maize", "Sorghum", "Millet"]
ZONES = list(ZONE_PARAMS.keys())
YEARS = list(range(2000, 2025))

BASIS_RISK = {"Zone I": 0.18, "Zone II": 0.28, "Zone III": 0.39, "Zone IV": 0.52, "Zone V": 0.63}


# ── 1. Generate climate_data.csv ───────────────────────────────────────────────
def generate_climate_data() -> pd.DataFrame:
    if os.path.exists(CLIMATE_CSV):
        print(f"  climate_data.csv already exists — skipping generation")
        return pd.read_csv(CLIMATE_CSV)

    rows = []
    for zone, p in ZONE_PARAMS.items():
        for crop in CROPS:
            crop_factor = {"Maize": 1.0, "Sorghum": 0.85, "Millet": 0.70}[crop]
            for year in YEARS:
                rain  = max(50, np.random.normal(p["rain_mu"], p["rain_sd"]))
                temp  = np.random.normal(p["temp_mu"], 1.5)
                spei  = np.random.normal(p["spei_mu"], 0.8)
                # Yield: GLM-inspired with SPEI as dominant driver
                yield_val = max(0.1, p["yield_mu"] * crop_factor * math.exp(0.0741 * spei + 0.0012 * (rain - p["rain_mu"]) / 100 + np.random.normal(0, 0.15)))
                premium = round(max(200, np.random.normal(p["premium_mu"], 150)), 1)
                payout  = round(max(0, np.random.normal(p["payout_mu"], p["payout_mu"] * 0.2)), 1)
                br      = round(max(0, min(1, BASIS_RISK[zone] + np.random.normal(0, 0.05))), 3)
                rows.append({
                    "Year": year, "Zone": zone, "Crop": crop,
                    "Rainfall_mm": round(rain, 1), "Temperature_C": round(temp, 2),
                    "Drought_SPEI": round(spei, 3), "Yield_tonnes_ha": round(yield_val, 3),
                    "Premium_ZWL": premium, "Payout_ZWL": payout, "Basis_Risk": br,
                })

    df = pd.DataFrame(rows)
    df.to_csv(CLIMATE_CSV, index=False)
    print(f"  Generated climate_data.csv — {len(df)} rows")
    return df


# ── 2. Generate farmer_survey.csv ─────────────────────────────────────────────
def generate_survey_data() -> pd.DataFrame:
    if os.path.exists(SURVEY_CSV):
        print(f"  farmer_survey.csv already exists — skipping generation")
        return pd.read_csv(SURVEY_CSV)

    rows = []
    edu_levels = ["Primary", "Secondary", "Tertiary"]
    edu_weights = [0.384, 0.416, 0.200]
    zone_adoption = {"Zone I": 0.62, "Zone II": 0.48, "Zone III": 0.31, "Zone IV": 0.22, "Zone V": 0.16}

    for i in range(500):
        zone = random.choices(ZONES, weights=[0.15, 0.20, 0.25, 0.25, 0.15])[0]
        adopted = random.random() < zone_adoption[zone]
        trust = round(np.random.normal(2.8 if adopted else 2.2, 0.6), 2)
        trust = max(1.0, min(4.0, trust))
        awareness = round(np.random.normal(3.5 if adopted else 3.2, 0.7), 2)
        awareness = max(1.0, min(5.0, awareness))
        rows.append({
            "Respondent_ID": f"R{i+1:04d}",
            "Age": int(np.random.normal(47.55, 10)),
            "Zone": zone,
            "Education_Level": random.choices(edu_levels, weights=edu_weights)[0],
            "Insurance_Adoption": adopted,
            "Trust_Score": trust,
            "Climate_Awareness": awareness,
            "Years_Farming": max(1, int(np.random.normal(18, 7))),
        })

    df = pd.DataFrame(rows)
    df.to_csv(SURVEY_CSV, index=False)
    print(f"  Generated farmer_survey.csv — {len(df)} rows")
    return df


# ── 3. Load into SQLite ────────────────────────────────────────────────────────
def seed_climate(df: pd.DataFrame, db):
    db.query(ClimateData).delete()
    col_map = {
        "Year": "year", "Zone": "zone", "Crop": "crop",
        "Rainfall_mm": "rainfall_mm", "Temperature_C": "temperature_c",
        "Drought_SPEI": "drought_spei", "Yield_tonnes_ha": "yield_tonnes_ha",
        "Premium_ZWL": "premium_zwl", "Payout_ZWL": "payout_zwl", "Basis_Risk": "basis_risk",
    }
    df = df.rename(columns=col_map)
    for _, row in df.iterrows():
        db.add(ClimateData(id=str(uuid.uuid4()), **{k: row[k] for k in col_map.values()}))
    db.commit()
    print(f"  Inserted {len(df)} rows into climate_data table")


def seed_survey(df: pd.DataFrame, db):
    db.query(FarmerSurvey).delete()
    col_map = {
        "Respondent_ID": "respondent_id", "Age": "age", "Zone": "zone",
        "Education_Level": "education_level", "Insurance_Adoption": "insurance_adopted",
        "Trust_Score": "trust_score", "Climate_Awareness": "climate_awareness",
        "Years_Farming": "years_farming",
    }
    df = df.rename(columns=col_map)
    for _, row in df.iterrows():
        db.add(FarmerSurvey(id=str(uuid.uuid4()), **{k: row[k] for k in col_map.values()}))
    db.commit()
    print(f"  Inserted {len(df)} rows into farmer_survey table")


def seed_zone_performance(climate_df: pd.DataFrame, db):
    db.query(ZonePerformance).delete()
    from services.calculator import calculate_loss_ratio, get_sustainability_status
    col_map = {"Zone": "zone", "Rainfall_mm": "rainfall_mm", "Yield_tonnes_ha": "yield_tonnes_ha",
               "Basis_Risk": "basis_risk", "Premium_ZWL": "premium_zwl", "Payout_ZWL": "payout_zwl"}
    df = climate_df.rename(columns={v: k for k, v in {
        "zone": "Zone", "rainfall_mm": "Rainfall_mm", "yield_tonnes_ha": "Yield_tonnes_ha",
        "basis_risk": "Basis_Risk", "premium_zwl": "Premium_ZWL", "payout_zwl": "Payout_ZWL",
    }.items()} if "Zone" not in climate_df.columns else {})

    static_density = {"Zone I": 4.2, "Zone II": 3.1, "Zone III": 2.4, "Zone IV": 1.8, "Zone V": 1.1}
    static_quality = {"Zone I": 0.91, "Zone II": 0.83, "Zone III": 0.74, "Zone IV": 0.65, "Zone V": 0.54}
    static_freq    = {"Zone I": 0.08, "Zone II": 0.22, "Zone III": 0.41, "Zone IV": 0.61, "Zone V": 0.78}

    zone_col = "Zone" if "Zone" in climate_df.columns else "zone"
    rain_col = "Rainfall_mm" if "Rainfall_mm" in climate_df.columns else "rainfall_mm"
    yield_col = "Yield_tonnes_ha" if "Yield_tonnes_ha" in climate_df.columns else "yield_tonnes_ha"
    br_col = "Basis_Risk" if "Basis_Risk" in climate_df.columns else "basis_risk"
    prem_col = "Premium_ZWL" if "Premium_ZWL" in climate_df.columns else "premium_zwl"
    pay_col = "Payout_ZWL" if "Payout_ZWL" in climate_df.columns else "payout_zwl"

    for zone in ZONES:
        zdf = climate_df[climate_df[zone_col] == zone]
        total_prem = float(zdf[prem_col].sum())
        total_pay  = float(zdf[pay_col].sum())
        lr = calculate_loss_ratio(total_pay, total_prem)
        db.add(ZonePerformance(
            id=str(uuid.uuid4()),
            zone=zone,
            avg_premium_zwl=round(float(zdf[prem_col].mean()), 2),
            avg_payout_zwl=round(float(zdf[pay_col].mean()), 2),
            claim_frequency=static_freq[zone],
            avg_basis_risk=round(float(zdf[br_col].mean()), 3),
            total_premiums=round(total_prem, 2),
            total_payouts=round(total_pay, 2),
            loss_ratio=round(lr, 4),
            sustainability_status=get_sustainability_status(lr),
            weather_station_density=static_density[zone],
            data_quality_score=static_quality[zone],
            avg_rainfall=round(float(zdf[rain_col].mean()), 1),
            avg_yield=round(float(zdf[yield_col].mean()), 3),
        ))
    db.commit()
    print("  Zone performance metrics saved")


def seed_glm(climate_df: pd.DataFrame, db):
    from services.models import run_gamma_glm
    col_map = {"Rainfall_mm": "rainfall_mm", "Temperature_C": "temperature_c",
               "Drought_SPEI": "drought_spei", "Yield_tonnes_ha": "yield_tonnes_ha"}
    df = climate_df.rename(columns=col_map) if "Rainfall_mm" in climate_df.columns else climate_df
    result = run_gamma_glm(df)
    db.query(GLMResult).filter(GLMResult.model_type == "gamma").delete()
    for p in result["predictors"]:
        db.add(GLMResult(
            id=str(uuid.uuid4()), model_type="gamma",
            predictor=p["name"], coefficient=p["coefficient"],
            std_error=p["std_error"], z_value=p["z_value"],
            p_value=p["p_value"], irr=p["irr"], significance=p["significance"],
            run_date=datetime.utcnow(),
        ))
    db.commit()
    print("  GLM results saved")


def seed_arimax(climate_df: pd.DataFrame, db):
    from services.models import run_arimax
    col_map = {"Zone": "zone", "Crop": "crop", "Year": "year",
               "Rainfall_mm": "rainfall_mm", "Drought_SPEI": "drought_spei",
               "Yield_tonnes_ha": "yield_tonnes_ha"}
    df = climate_df.rename(columns=col_map) if "Zone" in climate_df.columns else climate_df
    result = run_arimax(df, zone="Zone III", crop="Maize")
    db.query(ARIMAXResult).delete()
    for s in result["series"]:
        db.add(ARIMAXResult(
            id=str(uuid.uuid4()), zone="Zone III", crop="Maize",
            year=s["year"], actual_yield=s["actual_yield"],
            fitted_yield=s.get("fitted_yield"), forecast_yield=None,
            rmse=result["rmse"], ljung_box_p=result["ljung_box_p"],
            jarque_bera_p=result.get("jarque_bera_p", 0),
            run_date=datetime.utcnow(),
        ))
    db.commit()
    print(f"  ARIMAX results saved (RMSE={result['rmse']})")


# ── Main ───────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=== Crop Insurance Research Platform — Data Seeder ===\n")

    print("Step 1: Initialising database...")
    init_db()

    print("\nStep 2: Generating / loading CSV data...")
    climate_df = generate_climate_data()
    survey_df  = generate_survey_data()

    print("\nStep 3: Seeding database tables...")
    db = SessionLocal()
    try:
        seed_climate(climate_df, db)
        seed_survey(survey_df, db)
        seed_zone_performance(climate_df, db)

        print("\nStep 4: Running statistical models...")
        try:
            seed_glm(climate_df, db)
        except Exception as e:
            print(f"  GLM warning: {e}")

        try:
            seed_arimax(climate_df, db)
        except Exception as e:
            print(f"  ARIMAX warning: {e}")

    finally:
        db.close()

    print("\n=== All data loaded successfully! ===")
    print("You can now start the backend:  uvicorn main:app --reload --port 8000")
