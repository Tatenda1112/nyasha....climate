from __future__ import annotations

import math
from typing import Any

import pandas as pd
import statsmodels.api as sm
import statsmodels.formula.api as smf
from sqlalchemy import text
from sqlalchemy.orm import Session

FALLBACK = {
    "Intercept": 0.3832,
    "rainfall_mm": -0.0002,
    "temperature_c": 0.0046,
    "drought_spei": 0.0742,
}


class GammaGLMService:
    @staticmethod
    def _sig(p_value: float) -> str:
        if p_value < 0.001:
            return "***"
        if p_value < 0.01:
            return "**"
        if p_value < 0.05:
            return "*"
        if p_value < 0.1:
            return "."
        return "NS"

    @staticmethod
    def _fallback_prediction(rainfall_mm: float, temperature_c: float, drought_spei: float) -> float:
        eta = (
            FALLBACK["Intercept"]
            + FALLBACK["rainfall_mm"] * rainfall_mm
            + FALLBACK["temperature_c"] * temperature_c
            + FALLBACK["drought_spei"] * drought_spei
        )
        return max(0.49, min(5.16, math.exp(eta)))

    @staticmethod
    def fit_and_predict(db: Session, zone: str, crop: str, rainfall_mm: float, temperature_c: float, drought_spei: float) -> dict[str, Any]:
        q = text(
            """
            SELECT year, rainfall_mm, temperature_c, drought_spei, yield_tonnes_ha
            FROM climate_records
            WHERE zone = :zone AND crop = :crop
            ORDER BY year
            """
        )
        df = pd.read_sql(q, db.bind, params={"zone": zone, "crop": crop})

        if len(df) < 10:
            prediction = GammaGLMService._fallback_prediction(rainfall_mm, temperature_c, drought_spei)
            coefficients = []
            for key in ["Intercept", "rainfall_mm", "temperature_c", "drought_spei"]:
                coeff = FALLBACK[key]
                coefficients.append(
                    {
                        "predictor": key,
                        "coefficient": round(coeff, 6),
                        "std_err": 0.0,
                        "z_value": 0.0,
                        "p_value": 1.0,
                        "irr": round(math.exp(coeff), 6),
                        "significance": "Fallback",
                    }
                )
            return {
                "predicted_yield": round(prediction, 3),
                "coefficients": coefficients,
                "model_aic": None,
                "model_deviance": None,
                "note": "Fallback dissertation coefficients used due to insufficient data.",
            }

        model = smf.glm(
            "yield_tonnes_ha ~ rainfall_mm + temperature_c + drought_spei",
            data=df,
            family=sm.families.Gamma(link=sm.families.links.Log()),
        ).fit()

        predict_df = pd.DataFrame(
            [{"rainfall_mm": rainfall_mm, "temperature_c": temperature_c, "drought_spei": drought_spei}]
        )
        predicted_yield = float(model.predict(predict_df)[0])

        coefficients = []
        for name in model.params.index:
            p_value = float(model.pvalues[name])
            coeff = float(model.params[name])
            coefficients.append(
                {
                    "predictor": name,
                    "coefficient": round(coeff, 6),
                    "std_err": round(float(model.bse[name]), 6),
                    "z_value": round(float(model.tvalues[name]), 6),
                    "p_value": round(p_value, 6),
                    "irr": round(math.exp(coeff), 6),
                    "significance": GammaGLMService._sig(p_value),
                }
            )

        return {
            "predicted_yield": round(predicted_yield, 3),
            "coefficients": coefficients,
            "model_aic": round(float(model.aic), 4),
            "model_deviance": round(float(model.deviance), 4),
            "note": "Model fitted using historical climate_records for selected zone and crop.",
        }
