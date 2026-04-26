from datetime import datetime
import math
import os
import uuid
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Request
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from pydantic import BaseModel
from sqlalchemy.orm import Session

from services.calculator import (
    calculate_loss_ratio,
    calculate_trigger_payout,
    get_sustainability_recommendations,
    get_sustainability_status,
)
from services.database import SimulationLog, User, get_db
from services.models import forecast_arimax

router = APIRouter()

_optional_bearer = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)
_JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-in-production")
_JWT_ALG = os.getenv("JWT_ALGORITHM", "HS256")


ZONE_BASIS_RISK = {
    "Zone I": 0.18,
    "Zone II": 0.28,
    "Zone III": 0.39,
    "Zone IV": 0.52,
    "Zone V": 0.63,
}


def _get_optional_user(
    token: Optional[str] = Depends(_optional_bearer),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not token:
        return None
    try:
        payload = jwt.decode(token, _JWT_SECRET, algorithms=[_JWT_ALG])
        user_id = payload.get("sub")
        if user_id:
            return db.query(User).filter(User.id == user_id).first()
    except JWTError:
        pass
    return None


class SimulationRequest(BaseModel):
    zone: str = "Zone III"
    crop: str = "Maize"
    rainfall_mm: float = 468.0
    temperature_c: float = 26.0
    drought_spei: float = -1.2
    premium_zwl: float = 1200.0
    trigger_spei: float = -1.0
    max_payout_zwl: float = 2000.0
    subsidy_pct: float = 0.0


def _crop_yield_factor(crop: str) -> float:
    key = (crop or "").strip().lower()
    if key == "tobacco":
        return 0.95
    if key == "sorghum":
        return 0.9
    if key == "millet":
        return 0.85
    return 1.0


@router.post("/run")
def run_simulation(
    body: SimulationRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(_get_optional_user),
) -> Dict[str, Any]:
    climate_df = request.app.state.climate_df

    if climate_df is not None:
        try:
            forecast = forecast_arimax(
                climate_df,
                zone=body.zone,
                crop=body.crop,
                rainfall_mm=body.rainfall_mm,
                temperature_c=body.temperature_c,
                drought_spei=body.drought_spei,
            )
            predicted_yield = float(forecast["predicted_yield"])
        except Exception:
            predicted_yield = _simple_yield_estimate(body.drought_spei, body.zone, body.crop)
    else:
        predicted_yield = _simple_yield_estimate(body.drought_spei, body.zone, body.crop)

    trigger_met, estimated_payout = calculate_trigger_payout(
        body.drought_spei,
        body.trigger_spei,
        body.max_payout_zwl,
    )

    effective_premium = round(body.premium_zwl * (1 - body.subsidy_pct / 100), 2)
    loss_ratio = calculate_loss_ratio(estimated_payout, body.premium_zwl)
    basis_risk = ZONE_BASIS_RISK.get(body.zone, 0.37)
    sustainability_status = get_sustainability_status(loss_ratio)
    recommendations = get_sustainability_recommendations(loss_ratio, crop=body.crop)

    log = SimulationLog(
        id=str(uuid.uuid4()),
        user_id=current_user.id if current_user else "anonymous",
        zone=body.zone,
        crop=body.crop,
        rainfall_mm=body.rainfall_mm,
        temperature_c=body.temperature_c,
        drought_spei=body.drought_spei,
        premium_zwl=body.premium_zwl,
        payout_trigger=body.trigger_spei,
        max_payout=body.max_payout_zwl,
        subsidy_pct=body.subsidy_pct,
        predicted_yield=predicted_yield,
        loss_ratio=loss_ratio,
        trigger_met=trigger_met,
        estimated_payout=estimated_payout,
        recommendation="; ".join(recommendations),
        created_at=datetime.utcnow(),
    )
    db.add(log)
    db.commit()

    return {
        "predicted_yield": round(predicted_yield, 3),
        "trigger_met": trigger_met,
        "estimated_payout": estimated_payout,
        "loss_ratio": round(loss_ratio, 3),
        "basis_risk": basis_risk,
        "effective_premium": effective_premium,
        "sustainability_status": sustainability_status,
        "loss_ratio_status": sustainability_status,
        "recommendations": recommendations,
        "recommendation": recommendations,
        "reference": "Chiwandambebvu (2025) - Climate Risk and Crop Insurance in Zimbabwe",
    }


@router.get("/history")
def simulation_history(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(_get_optional_user),
) -> Dict[str, Any]:
    query = db.query(SimulationLog)
    if current_user:
        query = query.filter(SimulationLog.user_id == current_user.id)
    logs = query.order_by(SimulationLog.created_at.desc()).limit(20).all()
    rows = [
        {
            "id": l.id,
            "date": l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
            "zone": l.zone,
            "crop": l.crop,
            "drought_spei": l.drought_spei,
            "premium_zwl": l.premium_zwl,
            "predicted_yield": round(l.predicted_yield, 3) if l.predicted_yield else None,
            "loss_ratio": round(l.loss_ratio, 3) if l.loss_ratio else None,
            "sustainability_status": get_sustainability_status(l.loss_ratio) if l.loss_ratio else "",
            "trigger_met": l.trigger_met,
            "estimated_payout": l.estimated_payout,
        }
        for l in logs
    ]
    return {"history": rows, "total": len(rows)}


def _simple_yield_estimate(drought_spei: float, zone: str, crop: str) -> float:
    zone_base = {
        "Zone I": 4.2,
        "Zone II": 3.1,
        "Zone III": 2.1,
        "Zone IV": 1.3,
        "Zone V": 0.9,
    }
    base = zone_base.get(zone, 2.1)
    return round(base * _crop_yield_factor(crop) * math.exp(0.0741 * drought_spei), 3)
