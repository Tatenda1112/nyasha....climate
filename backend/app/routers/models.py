from __future__ import annotations

import pandas as pd
import statsmodels.api as sm
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from scipy.stats import shapiro
from sqlalchemy import text
from sqlalchemy.orm import Session
from statsmodels.stats.diagnostic import het_breuschpagan
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.tsa.stattools import adfuller

from app.db.session import get_db
from app.models.arimax import ARIMAXService
from app.models.gamma_glm import GammaGLMService
from app.routers.auth import get_current_user

router = APIRouter()


class ModelRequest(BaseModel):
    zone: str
    crop: str
    rainfall_mm: float
    temperature_c: float
    drought_spei: float


def normalize_zone(zone: str) -> str:
    if zone.lower().startswith("zone"):
        return zone
    return f"Zone {zone}"


@router.post("/glm/predict")
def predict_glm(
    payload: ModelRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    return GammaGLMService.fit_and_predict(
        db=db,
        zone=normalize_zone(payload.zone),
        crop=payload.crop,
        rainfall_mm=payload.rainfall_mm,
        temperature_c=payload.temperature_c,
        drought_spei=payload.drought_spei,
    )


@router.post("/arimax/forecast")
def arimax_forecast(
    payload: ModelRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    return ARIMAXService.forecast(
        db=db,
        zone=normalize_zone(payload.zone),
        crop=payload.crop,
        rainfall_mm=payload.rainfall_mm,
        temperature_c=payload.temperature_c,
        drought_spei=payload.drought_spei,
    )


@router.get("/diagnostics")
def diagnostics(
    zone: str = Query("III"),
    crop: str = Query("Maize"),
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    normalized_zone = normalize_zone(zone)
    q = text(
        """
        SELECT rainfall_mm, temperature_c, drought_spei, yield_tonnes_ha
        FROM climate_records
        WHERE zone = :zone AND crop = :crop
        ORDER BY year
        """
    )
    df = pd.read_sql(q, db.bind, params={"zone": normalized_zone, "crop": crop})

    if df.empty:
        return {
            "shapiro_wilk": {"statistic": 0.0, "p_value": 1.0, "result": "No data"},
            "breusch_pagan": {"statistic": 0.0, "p_value": 1.0, "result": "No data"},
            "vif": [],
            "adf": {"statistic": 0.0, "p_value": 1.0, "result": "No data"},
        }

    sh_stat, sh_p = shapiro(df["yield_tonnes_ha"])

    x = df[["rainfall_mm", "temperature_c", "drought_spei"]]
    x_const = sm.add_constant(x)
    ols = sm.OLS(df["yield_tonnes_ha"], x_const).fit()
    bp_stat, bp_p, _, _ = het_breuschpagan(ols.resid, x_const)

    vif = []
    for i, col in enumerate(x_const.columns):
        val = float(variance_inflation_factor(x_const.values, i))
        vif.append(
            {
                "variable": col,
                "vif": round(val, 4),
                "result": "No issue" if val < 5 else "High",
            }
        )

    adf_stat, adf_p, _, _, _, _ = adfuller(df["yield_tonnes_ha"])

    return {
        "shapiro_wilk": {
            "statistic": round(float(sh_stat), 4),
            "p_value": round(float(sh_p), 4),
            "result": "Pass" if sh_p > 0.05 else "Fail",
        },
        "breusch_pagan": {
            "statistic": round(float(bp_stat), 4),
            "p_value": round(float(bp_p), 4),
            "result": "Pass" if bp_p > 0.05 else "Fail",
        },
        "vif": vif,
        "adf": {
            "statistic": round(float(adf_stat), 4),
            "p_value": round(float(adf_p), 4),
            "result": "Stationary" if adf_p < 0.05 else "Non-stationary",
        },
    }
