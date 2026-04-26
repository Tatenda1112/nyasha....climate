from typing import Any, Dict
import math

from fastapi import APIRouter, Request
import pandas as pd
from pydantic import BaseModel

from services.models import (
    forecast_arimax,
    run_arimax,
    run_binomial_glm,
    run_gamma_glm,
    run_glm_diagnostics,
    run_poisson_glm,
)

router = APIRouter()


class ModelInput(BaseModel):
    zone: str = "Zone III"
    crop: str = "Maize"
    rainfall_mm: float = 600.0
    temperature_c: float = 26.0
    drought_spei: float = 0.0


def _has_climate_data(request: Request) -> bool:
    climate_df = getattr(request.app.state, "climate_df", None)
    required = ["rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha"]
    return climate_df is not None and len(climate_df) > 0 and all(col in climate_df.columns for col in required)


def _climate_readiness_message(request: Request) -> str:
    climate_df = getattr(request.app.state, "climate_df", None)
    required = ["rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha"]

    if climate_df is None or len(climate_df) == 0:
        return "No climate rows loaded. Upload climate CSV first."

    missing = [col for col in required if col not in climate_df.columns]
    if missing:
        available = ", ".join(map(str, climate_df.columns.tolist()))
        return f"Missing required columns: {', '.join(missing)}. Available columns: {available}"

    frame = climate_df[required].copy()
    for col in required:
        frame[col] = pd.to_numeric(frame[col], errors="coerce")
    frame = frame.dropna()
    frame = frame[frame["yield_tonnes_ha"] > 0]

    if len(frame) < 10:
        return f"Not enough valid rows after cleaning. Need >=10 positive-yield rows, found {len(frame)}."
    return ""


def _subset(df, zone: str, crop: str):
    out = df
    if "zone" in out.columns:
        out = out[out["zone"].astype(str).str.strip() == zone]
    if "crop" in out.columns:
        out = out[out["crop"].astype(str).str.strip().str.lower() == crop.lower()]
    return out


def _predict_from_gamma_coefficients(coefficients: list[dict[str, Any]], body: ModelInput, fallback: float) -> float:
    coef_map: Dict[str, float] = {}
    for row in coefficients:
        name = str(row.get("predictor", "")).strip().lower()
        coef = row.get("coefficient")
        if coef is None:
            continue
        try:
            coef_map[name] = float(coef)
        except Exception:
            continue

    intercept = coef_map.get("intercept", 0.0)
    rainfall = coef_map.get("rainfall (mm)", 0.0)
    temperature = coef_map.get("temperature (c)", coef_map.get("temperature (°c)", 0.0))
    spei = coef_map.get("drought spei", 0.0)

    eta = intercept + (rainfall * body.rainfall_mm) + (temperature * body.temperature_c) + (spei * body.drought_spei)
    prediction = math.exp(eta)
    if not math.isfinite(prediction) or prediction <= 0:
        return fallback
    return round(prediction, 3)


@router.post("/glm/predict")
def glm_predict(body: ModelInput, request: Request) -> Dict[str, Any]:
    if not _has_climate_data(request):
        readiness = _climate_readiness_message(request)
        return {
            "coefficients": [],
            "predicted_yield": 0,
            "model_aic": None,
            "model_deviance": None,
            "no_data": True,
            "message": f"Gamma GLM not ready. {readiness}",
        }

    climate_df = request.app.state.climate_df
    model_df = _subset(climate_df, body.zone, body.crop)
    if len(model_df) < 10:
        model_df = climate_df

    try:
        glm_result = run_gamma_glm(model_df)
        coefficients = [
            {
                "predictor": row.get("name"),
                "coefficient": row.get("coefficient"),
                "std_err": row.get("std_error"),
                "z_value": row.get("z_value"),
                "p_value": row.get("p_value"),
                "irr": row.get("irr"),
                "significance": row.get("significance"),
            }
            for row in glm_result.get("predictors", [])
        ]

        mean_yield = float(model_df["yield_tonnes_ha"].dropna().mean()) if "yield_tonnes_ha" in model_df.columns else 0.0
        predicted = _predict_from_gamma_coefficients(coefficients, body, fallback=round(mean_yield, 3))

        fit = glm_result.get("model_fit", {})
        return {
            "coefficients": coefficients,
            "predicted_yield": predicted,
            "model_aic": fit.get("aic"),
            "model_deviance": fit.get("deviance"),
            "rows_used": int(len(model_df)),
            "no_data": False,
        }
    except Exception as exc:
        return {
            "coefficients": [],
            "predicted_yield": 0,
            "model_aic": None,
            "model_deviance": None,
            "no_data": True,
            "message": f"Gamma GLM calculation failed: {exc}",
        }


@router.post("/glm/poisson")
def poisson_predict(body: ModelInput, request: Request) -> Dict[str, Any]:
    if not _has_climate_data(request):
        readiness = _climate_readiness_message(request)
        return {
            "coefficients": [],
            "model_aic": None,
            "model_deviance": None,
            "no_data": True,
            "message": f"Poisson GLM not ready. {readiness}",
        }

    climate_df = request.app.state.climate_df
    model_df = _subset(climate_df, body.zone, body.crop)
    if len(model_df) < 10:
        model_df = climate_df

    try:
        result = run_poisson_glm(model_df)
        return {
            "coefficients": [
                {
                    "predictor": p.get("name"),
                    "coefficient": p.get("coefficient"),
                    "std_err": p.get("std_error"),
                    "z_value": p.get("z_value"),
                    "p_value": p.get("p_value"),
                    "irr": p.get("irr"),
                    "significance": p.get("significance"),
                }
                for p in result.get("predictors", [])
            ],
            "model_aic": result.get("model_fit", {}).get("aic"),
            "model_deviance": result.get("model_fit", {}).get("deviance"),
            "no_data": False,
        }
    except Exception as exc:
        return {
            "coefficients": [],
            "model_aic": None,
            "model_deviance": None,
            "no_data": True,
            "message": f"Poisson GLM calculation failed: {exc}",
        }


@router.post("/glm/binomial")
def binomial_predict(body: ModelInput, request: Request) -> Dict[str, Any]:
    if not _has_climate_data(request):
        readiness = _climate_readiness_message(request)
        return {
            "coefficients": [],
            "model_aic": None,
            "model_deviance": None,
            "threshold": None,
            "no_data": True,
            "message": f"Binomial GLM not ready. {readiness}",
        }

    climate_df = request.app.state.climate_df
    model_df = _subset(climate_df, body.zone, body.crop)
    if len(model_df) < 10:
        model_df = climate_df

    try:
        result = run_binomial_glm(model_df)
        return {
            "coefficients": [
                {
                    "predictor": p.get("name"),
                    "coefficient": p.get("coefficient"),
                    "std_err": p.get("std_error"),
                    "z_value": p.get("z_value"),
                    "p_value": p.get("p_value"),
                    "irr": p.get("odds_ratio"),
                    "significance": p.get("significance"),
                }
                for p in result.get("predictors", [])
            ],
            "model_aic": result.get("model_fit", {}).get("aic"),
            "model_deviance": result.get("model_fit", {}).get("deviance"),
            "threshold": result.get("model_fit", {}).get("threshold"),
            "no_data": False,
        }
    except Exception as exc:
        return {
            "coefficients": [],
            "model_aic": None,
            "model_deviance": None,
            "threshold": None,
            "no_data": True,
            "message": f"Binomial GLM calculation failed: {exc}",
        }


@router.post("/arimax/forecast")
def arimax_forecast(body: ModelInput, request: Request) -> Dict[str, Any]:
    if not _has_climate_data(request):
        readiness = _climate_readiness_message(request)
        return {
            "predicted_yield": 0,
            "parameters": [],
            "fit_diagnostics": {
                "rmse": 0,
                "ljung_box_p": 0,
                "ljung_box_status": "no_data",
                "jarque_bera_p": 0,
                "jarque_bera_status": "no_data",
                "aic": None,
            },
            "scenarios": {
                "normal": {"rainfall": 0, "spei": 0, "yield": 0},
                "drought": {"rainfall": 0, "spei": 0, "yield": 0},
                "wet": {"rainfall": 0, "spei": 0, "yield": 0},
            },
            "no_data": True,
            "message": f"ARIMAX not ready. {readiness}",
        }

    climate_df = request.app.state.climate_df
    model_df = _subset(climate_df, body.zone, body.crop)
    if len(model_df) < 10:
        model_df = climate_df

    try:
        forecast = forecast_arimax(
            climate_df,
            zone=body.zone,
            crop=body.crop,
            rainfall_mm=body.rainfall_mm,
            temperature_c=body.temperature_c,
            drought_spei=body.drought_spei,
        )
        fit = forecast.get("model_diagnostics", {})

        params_source = run_arimax(model_df, zone=body.zone, crop=body.crop)
        params = [
            {
                "name": k,
                "coeff": v,
                "p_value": None,
                "significance": "",
            }
            for k, v in params_source.get("params", {}).items()
        ]

        normal = forecast_arimax(climate_df, body.zone, body.crop, 600, body.temperature_c, 0.0)
        drought = forecast_arimax(climate_df, body.zone, body.crop, 350, body.temperature_c, -2.0)
        wet = forecast_arimax(climate_df, body.zone, body.crop, 800, body.temperature_c, 1.0)

        lj = float(fit.get("ljung_box_p", 0))
        jb = float(fit.get("jarque_bera_p", 0))

        return {
            "predicted_yield": forecast.get("predicted_yield", 0),
            "parameters": params,
            "fit_diagnostics": {
                "rmse": fit.get("rmse", 0),
                "ljung_box_p": lj,
                "ljung_box_status": "pass" if lj > 0.05 else "fail",
                "jarque_bera_p": jb,
                "jarque_bera_status": "pass" if jb > 0.05 else "fail",
                "aic": fit.get("aic"),
            },
            "scenarios": {
                "normal": {"rainfall": 600, "spei": 0.0, "yield": normal.get("predicted_yield", 0)},
                "drought": {"rainfall": 350, "spei": -2.0, "yield": drought.get("predicted_yield", 0)},
                "wet": {"rainfall": 800, "spei": 1.0, "yield": wet.get("predicted_yield", 0)},
            },
            "no_data": False,
        }
    except Exception as exc:
        return {
            "predicted_yield": 0,
            "parameters": [],
            "fit_diagnostics": {
                "rmse": 0,
                "ljung_box_p": 0,
                "ljung_box_status": "error",
                "jarque_bera_p": 0,
                "jarque_bera_status": "error",
                "aic": None,
            },
            "scenarios": {
                "normal": {"rainfall": 0, "spei": 0, "yield": 0},
                "drought": {"rainfall": 0, "spei": 0, "yield": 0},
                "wet": {"rainfall": 0, "spei": 0, "yield": 0},
            },
            "no_data": True,
            "message": f"ARIMAX calculation failed: {exc}",
        }


@router.get("/diagnostics")
def diagnostics(request: Request, zone: str = "III", crop: str = "Maize") -> Dict[str, Any]:
    if not _has_climate_data(request):
        readiness = _climate_readiness_message(request)
        return {
            "shapiro_wilk": {"statistic": 0, "p_value": 0, "result": "no_data"},
            "breusch_pagan": {"statistic": 0, "p_value": 0, "result": "no_data"},
            "vif": [],
            "adf": {"statistic": 0, "p_value": 0, "result": "no_data"},
            "no_data": True,
            "message": f"Diagnostics not ready. {readiness}",
        }

    climate_df = request.app.state.climate_df
    zone_name = zone if zone.startswith("Zone") else f"Zone {zone}"
    model_df = _subset(climate_df, zone_name, crop)
    if len(model_df) < 10:
        model_df = climate_df

    try:
        diag = run_glm_diagnostics(model_df)
        return {
            "shapiro_wilk": diag.get("shapiro_wilk", {}),
            "breusch_pagan": diag.get("breusch_pagan", {}),
            "vif": diag.get("vif_results", []),
            "adf": diag.get("adf_test", {}),
            "no_data": False,
        }
    except Exception as exc:
        return {
            "shapiro_wilk": {"statistic": 0, "p_value": 0, "result": "error"},
            "breusch_pagan": {"statistic": 0, "p_value": 0, "result": "error"},
            "vif": [],
            "adf": {"statistic": 0, "p_value": 0, "result": "error"},
            "no_data": True,
            "message": f"Diagnostics calculation failed: {exc}",
        }


@router.post("/export")
def export_model_results(body: ModelInput, request: Request) -> Dict[str, Any]:
    gamma = glm_predict(body, request)
    poisson = poisson_predict(body, request)
    binomial = binomial_predict(body, request)
    arimax = arimax_forecast(body, request)
    diagnostics_result = diagnostics(request, zone=body.zone.replace("Zone ", ""), crop=body.crop)

    return {
        "zone": body.zone,
        "crop": body.crop,
        "inputs": {
            "rainfall_mm": body.rainfall_mm,
            "temperature_c": body.temperature_c,
            "drought_spei": body.drought_spei,
        },
        "gamma_glm": gamma,
        "poisson_glm": poisson,
        "binomial_glm": binomial,
        "arimax": arimax,
        "diagnostics": diagnostics_result,
    }
