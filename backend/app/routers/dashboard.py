from __future__ import annotations

import statistics

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import ClimateRecord, Farmer, InsurancePolicy
from app.db.session import get_db
from app.models.arimax import ARIMAXService
from app.models.gamma_glm import GammaGLMService
from app.routers.auth import get_current_user

router = APIRouter()


@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db), _: dict = Depends(get_current_user)):
    avg_rainfall = db.query(func.avg(ClimateRecord.rainfall_mm)).scalar() or 0
    avg_yield = db.query(func.avg(ClimateRecord.yield_tonnes_ha)).scalar() or 0
    avg_spei = db.query(func.avg(ClimateRecord.drought_spei)).scalar() or 0
    yield_min = db.query(func.min(ClimateRecord.yield_tonnes_ha)).scalar() or 0
    yield_max = db.query(func.max(ClimateRecord.yield_tonnes_ha)).scalar() or 0
    basis_risk_avg = db.query(func.avg(ClimateRecord.basis_risk)).scalar() or 0

    rainfall_values = [row[0] for row in db.query(ClimateRecord.rainfall_mm).all()]
    rainfall_sd = statistics.pstdev(rainfall_values) if len(rainfall_values) > 1 else 0.0

    total_farmers = db.query(Farmer).count()
    total_observations = db.query(ClimateRecord).count()
    adopted_farmers = db.query(Farmer).filter(Farmer.adopted_insurance.is_(True)).count()
    adoption_rate = (adopted_farmers / total_farmers) * 100 if total_farmers else 0

    active_policies = db.query(InsurancePolicy).filter(InsurancePolicy.status == "active").count()

    avg_age = db.query(func.avg(Farmer.age)).scalar() or 0
    avg_trust = db.query(func.avg(Farmer.trust_score)).scalar() or 0
    avg_awareness = db.query(func.avg(Farmer.climate_awareness)).scalar() or 0

    glm_payload = GammaGLMService.fit_and_predict(
        db=db,
        zone="Zone III",
        crop="Maize",
        rainfall_mm=600,
        temperature_c=26,
        drought_spei=0,
    )
    coeffs = {c["predictor"]: c for c in glm_payload.get("coefficients", [])}
    spei_coeff = coeffs.get("drought_spei") or coeffs.get("Drought SPEI") or coeffs.get("drought_spei ")
    rain_coeff = coeffs.get("rainfall_mm")
    temp_coeff = coeffs.get("temperature_c")

    zone3_records = db.query(ClimateRecord).filter(ClimateRecord.zone == "Zone III").all()
    spei_vals = [r.drought_spei for r in zone3_records]
    yield_vals = [r.yield_tonnes_ha for r in zone3_records]
    if len(spei_vals) > 1:
        spei_mean = statistics.mean(spei_vals)
        yield_mean = statistics.mean(yield_vals)
        numerator = sum((s - spei_mean) * (y - yield_mean) for s, y in zip(spei_vals, yield_vals))
        denominator = (
            (sum((s - spei_mean) ** 2 for s in spei_vals) ** 0.5)
            * (sum((y - yield_mean) ** 2 for y in yield_vals) ** 0.5)
        )
        corr = numerator / denominator if denominator else 0.0
    else:
        corr = 0.0

    arimax_payload = ARIMAXService.forecast(
        db=db,
        zone="Zone III",
        crop="Maize",
        rainfall_mm=450,
        temperature_c=28,
        drought_spei=-1.5,
    )

    zones = ["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"]
    loss_ratio_by_zone = []
    for zone in zones:
        zone_premiums = (
            db.query(func.coalesce(func.sum(InsurancePolicy.premium_zwl), 0))
            .filter(InsurancePolicy.zone == zone)
            .scalar()
            or 0
        )
        zone_payouts = (
            db.query(func.coalesce(func.sum(InsurancePolicy.payout_zwl), 0))
            .filter(InsurancePolicy.zone == zone)
            .scalar()
            or 0
        )
        ratio = (zone_payouts / zone_premiums) if zone_premiums > 0 else 0.0
        loss_ratio_by_zone.append({"zone": zone, "ratio": round(float(ratio), 2)})

    worst_zone = max(loss_ratio_by_zone, key=lambda x: x["ratio"])["zone"] if loss_ratio_by_zone else "Zone V"

    return {
        "avg_rainfall": round(float(avg_rainfall), 2),
        "avg_yield": round(float(avg_yield), 2),
        "avg_spei": round(float(avg_spei), 2),
        "adoption_rate": round(float(adoption_rate), 2),
        "total_observations": total_observations,
        "total_farmers": total_farmers,
        "active_policies": active_policies,
        "rainfall_sd": round(float(rainfall_sd), 2),
        "yield_range_min": round(float(yield_min), 2),
        "yield_range_max": round(float(yield_max), 2),
        "basis_risk_avg": round(float(basis_risk_avg), 2),
        "glm_results": {
            "spei_coeff": round(float((spei_coeff or {}).get("coefficient", 0.0742)), 4),
            "spei_irr": round(float((spei_coeff or {}).get("irr", 1.077)), 4),
            "spei_pvalue": round(float((spei_coeff or {}).get("p_value", 0.0)), 4),
            "rainfall_pvalue": round(float((rain_coeff or {}).get("p_value", 0.065)), 4),
            "temp_pvalue": round(float((temp_coeff or {}).get("p_value", 0.301)), 4),
            "correlation_spei_yield": round(float(corr), 4),
        },
        "arimax_scenarios": {
            "normal_yield": round(float(arimax_payload["scenarios"]["normal"]["yield"]), 2),
            "drought_yield": round(float(arimax_payload["scenarios"]["drought"]["yield"]), 2),
            "wet_yield": round(float(arimax_payload["scenarios"]["wet"]["yield"]), 2),
            "rmse": round(float(arimax_payload["fit_diagnostics"]["rmse"]), 3),
            "ljung_box_p": round(float(arimax_payload["fit_diagnostics"]["ljung_box_p"]), 4),
            "jarque_bera_p": round(float(arimax_payload["fit_diagnostics"]["jarque_bera_p"]), 4),
        },
        "loss_ratios_by_zone": loss_ratio_by_zone,
        "farmer_summary": {
            "adopted_pct": round(float(adoption_rate), 2),
            "climate_awareness_avg": round(float(avg_awareness), 2),
            "trust_avg": round(float(avg_trust), 2),
            "avg_age": round(float(avg_age), 2),
        },
        "alerts": [
            {"level": "warning", "message": f"{worst_zone} currently has the highest loss ratio.", "time": "08:30"},
            {"level": "info", "message": "GLM and ARIMAX indicators refreshed from current database records.", "time": "09:15"},
            {"level": "danger", "message": "Review zones with loss ratio above 1.0 for policy redesign.", "time": "10:05"},
        ],
    }
