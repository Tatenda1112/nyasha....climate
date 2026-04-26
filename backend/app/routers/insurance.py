from __future__ import annotations

from sqlalchemy import func
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.models import ClimateRecord, InsurancePolicy
from app.db.session import get_db
from app.models.arimax import ARIMAXService
from app.models.premium_calc import calculate_premium
from app.routers.auth import get_current_user
from app.schemas.insurance import (
    InsuranceMetric,
    InsuranceSimulationRequest,
    InsuranceSimulationResponse,
    PremiumRequest,
    PremiumResponse,
)

router = APIRouter()


def loss_ratio_status(ratio: float) -> str:
    if ratio < 0.8:
        return "Sustainable"
    if ratio <= 1.3:
        return "Watch"
    if ratio <= 2.0:
        return "Unsustainable"
    return "Critical"


@router.get("/metrics", response_model=list[InsuranceMetric])
def insurance_metrics(db: Session = Depends(get_db), _: dict = Depends(get_current_user)) -> list[InsuranceMetric]:
    zones = ["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"]
    items: list[InsuranceMetric] = []

    for zone in zones:
        total_premiums = (
            db.query(func.coalesce(func.sum(InsurancePolicy.premium_zwl), 0))
            .filter(InsurancePolicy.zone == zone)
            .scalar()
            or 0
        )
        total_payouts = (
            db.query(func.coalesce(func.sum(InsurancePolicy.payout_zwl), 0))
            .filter(InsurancePolicy.zone == zone)
            .scalar()
            or 0
        )
        policy_count = db.query(InsurancePolicy).filter(InsurancePolicy.zone == zone).count()
        claimed_count = (
            db.query(InsurancePolicy)
            .filter(InsurancePolicy.zone == zone, InsurancePolicy.status == "claimed")
            .count()
        )

        avg_premium = total_premiums / policy_count if policy_count else 0.0
        avg_payout = total_payouts / policy_count if policy_count else 0.0
        claim_frequency = claimed_count / policy_count if policy_count else 0.0
        loss_ratio = total_payouts / total_premiums if total_premiums > 0 else 0.0

        basis_risk = (
            db.query(func.coalesce(func.avg(ClimateRecord.basis_risk), 0))
            .filter(ClimateRecord.zone == zone)
            .scalar()
            or 0
        )

        items.append(
            InsuranceMetric(
                zone=zone,
                avg_premium=round(float(avg_premium), 2),
                avg_payout=round(float(avg_payout), 2),
                claim_frequency=round(float(claim_frequency), 2),
                basis_risk=round(float(basis_risk), 2),
                total_premiums=round(float(total_premiums), 2),
                total_payouts=round(float(total_payouts), 2),
                loss_ratio=round(float(loss_ratio), 2),
                status=loss_ratio_status(loss_ratio),
            )
        )

    return items


@router.post("/simulate", response_model=InsuranceSimulationResponse)
def simulate_insurance(
    payload: InsuranceSimulationRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
) -> InsuranceSimulationResponse:
    forecast = ARIMAXService.forecast(
        db=db,
        zone=payload.zone,
        crop=payload.crop,
        rainfall_mm=payload.rainfall_mm,
        temperature_c=payload.temperature_c,
        drought_spei=payload.drought_spei,
    )

    predicted_yield = float(forecast["predicted_yield"])
    trigger_met = payload.drought_spei <= payload.trigger_spei

    drought_intensity = max(0.0, abs(min(payload.drought_spei, 0.0)))
    payout_factor = min(1.0, drought_intensity / 3.0)
    gross_payout = payload.max_payout_zwl * payout_factor if trigger_met else 0.0
    subsidy_multiplier = max(0.0, 1 - (payload.subsidy_pct / 100.0))
    estimated_payout = gross_payout * subsidy_multiplier

    effective_premium = payload.premium_zwl * subsidy_multiplier
    loss_ratio = estimated_payout / max(effective_premium, 1)
    basis_risk = round(max(0.11, min(0.72, 0.28 + drought_intensity * 0.06)), 2)

    recommendations: list[str] = []
    if loss_ratio > 1.0:
        recommendations.append(f"Raise premium to ZWL {payload.premium_zwl * 1.3:.2f}")
        recommendations.append(f"Adjust trigger threshold to SPEI {payload.trigger_spei * 0.8:.2f}")
        recommendations.append("Apply 30% government subsidy")
        recommendations.append(f"Cap maximum payout at ZWL {payload.max_payout_zwl * 0.78:.2f}")
    else:
        recommendations.append("Current design is within sustainable range.")

    return InsuranceSimulationResponse(
        predicted_yield=round(predicted_yield, 3),
        trigger_met=trigger_met,
        estimated_payout=round(estimated_payout, 2),
        loss_ratio=round(loss_ratio, 3),
        basis_risk=basis_risk,
        loss_ratio_status=loss_ratio_status(loss_ratio),
        recommendations=recommendations,
    )


@router.post("/calculate-premium", response_model=PremiumResponse)
def calculate_insurance_premium(
    payload: PremiumRequest,
    _: dict = Depends(get_current_user),
) -> PremiumResponse:
    result = calculate_premium(payload.zone, payload.crop, payload.farm_size_ha)
    return PremiumResponse(**result)
