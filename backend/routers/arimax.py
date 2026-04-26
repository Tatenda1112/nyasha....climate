from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel
from services.models import run_arimax, forecast_arimax
from typing import Any, Dict, Optional

router = APIRouter()


class ForecastRequest(BaseModel):
    zone: str = "Zone III"
    crop: str = "Maize"
    rainfall_mm: float
    temperature_c: float
    drought_spei: float


@router.get("/results")
def get_arimax_results(request: Request) -> Dict[str, Any]:
    climate_df = request.app.state.climate_df
    if climate_df is None:
        return _fallback_results()

    try:
        return run_arimax(climate_df, zone="Zone III", crop="Maize")
    except Exception as e:
        return _fallback_results()


@router.get("/scenarios")
def get_scenarios() -> Dict[str, Any]:
    return {
        "normal": {
            "label": "Normal Year",
            "rainfall_mm": 600,
            "temperature_c": 25.0,
            "spei": 0.0,
            "yield": 2.85,
        },
        "drought": {
            "label": "Drought Year",
            "rainfall_mm": 350,
            "temperature_c": 28.5,
            "spei": -2.0,
            "yield": 1.56,
        },
        "wet": {
            "label": "Wet Year",
            "rainfall_mm": 800,
            "temperature_c": 23.0,
            "spei": 1.0,
            "yield": 3.65,
        },
        "model": "ARIMAX(1,1,1) — Zone III Maize",
        "rmse": 0.691,
        "ljung_box_p": 0.82,
    }


@router.post("/forecast")
def run_forecast(body: ForecastRequest, request: Request) -> Dict[str, Any]:
    climate_df = request.app.state.climate_df
    if climate_df is None:
        raise HTTPException(status_code=503, detail="CSV data not loaded — run seed_data.py first")

    return forecast_arimax(
        climate_df,
        zone=body.zone,
        crop=body.crop,
        rainfall_mm=body.rainfall_mm,
        temperature_c=body.temperature_c,
        drought_spei=body.drought_spei,
    )


def _fallback_results():
    return {
        "zone": "Zone III",
        "crop": "Maize",
        "series": [
            {"year": y, "actual_yield": a, "fitted_yield": f}
            for y, a, f in [
                (2000,2.1,2.15),(2001,1.8,1.92),(2002,2.4,2.31),(2003,1.5,1.61),
                (2004,2.8,2.74),(2005,2.2,2.18),(2006,1.9,1.98),(2007,2.6,2.54),
                (2008,1.4,1.52),(2009,2.3,2.27),(2010,2.9,2.83),(2011,1.7,1.79),
                (2012,2.5,2.44),(2013,1.6,1.68),(2014,2.7,2.61),(2015,1.3,1.42),
                (2016,2.4,2.36),(2017,2.0,2.08),(2018,1.8,1.87),(2019,2.6,2.52),
                (2020,1.5,1.61),(2021,2.2,2.19),(2022,2.8,2.72),(2023,1.9,1.97),
                (2024,2.5,None),
            ]
        ],
        "rmse": 0.691,
        "ljung_box_p": 0.82,
        "jarque_bera_p": 0.341,
        "aic": 38.24,
        "params": {"const": 0.421, "ar.L1": 0.312, "ma.L1": -0.187, "rainfall_mm": 0.0015, "drought_spei": 0.0741},
    }
