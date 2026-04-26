from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_
from sqlalchemy.orm import Session

from app.db.models import Farmer, InsurancePolicy
from app.db.session import get_db
from app.routers.auth import get_current_user
from app.schemas.farmer import ClaimRequest, FarmerCreateRequest, FarmerPolicyResponse, FarmerResponse

router = APIRouter()


@router.post("", response_model=FarmerResponse)
def create_farmer(
    payload: FarmerCreateRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
) -> FarmerResponse:
    farmer = Farmer(
        name=payload.name,
        zone=payload.zone,
        farm_size_ha=payload.farm_size_ha,
        education_level=payload.education_level,
        adopted_insurance=payload.adopted_insurance,
        trust_score=payload.trust_score,
        climate_awareness=payload.climate_awareness,
        age=payload.age,
    )
    db.add(farmer)
    db.commit()
    db.refresh(farmer)

    return FarmerResponse(
        id=farmer.id,
        name=farmer.name,
        zone=farmer.zone,
        age=farmer.age,
        education_level=farmer.education_level,
        adopted_insurance=farmer.adopted_insurance,
        trust_score=round(float(farmer.trust_score), 2),
        climate_awareness=round(float(farmer.climate_awareness), 2),
        farm_size_ha=round(float(farmer.farm_size_ha), 2),
    )


@router.get("")
def list_farmers(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    zone: str | None = Query(None),
    education: str | None = Query(None),
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    query = db.query(Farmer)

    if zone:
        query = query.filter(Farmer.zone == zone)
    if education:
        query = query.filter(Farmer.education_level == education)

    total = query.count()
    rows = query.offset((page - 1) * size).limit(size).all()

    items = [
        FarmerResponse(
            id=r.id,
            name=r.name,
            zone=r.zone,
            age=r.age,
            education_level=r.education_level,
            adopted_insurance=r.adopted_insurance,
            trust_score=round(float(r.trust_score), 2),
            climate_awareness=round(float(r.climate_awareness), 2),
            farm_size_ha=round(float(r.farm_size_ha), 2),
        )
        for r in rows
    ]

    return {"items": items, "total": total, "page": page, "size": size}


@router.get("/adoption-stats")
def adoption_stats(db: Session = Depends(get_db), _: dict = Depends(get_current_user)):
    zones = ["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"]
    zone_stats = []
    for zone in zones:
        total = db.query(Farmer).filter(Farmer.zone == zone).count()
        adopted = db.query(Farmer).filter(and_(Farmer.zone == zone, Farmer.adopted_insurance.is_(True))).count()
        zone_stats.append({"zone": zone, "adoption_rate": round((adopted / total) * 100, 2) if total else 0.0})

    education_levels = ["Primary", "Secondary", "Tertiary"]
    education_stats = []
    for edu in education_levels:
        total = db.query(Farmer).filter(Farmer.education_level == edu).count()
        adopted = db.query(Farmer).filter(
            and_(Farmer.education_level == edu, Farmer.adopted_insurance.is_(True))
        ).count()
        education_stats.append(
            {"education_level": edu, "adoption_rate": round((adopted / total) * 100, 2) if total else 0.0}
        )

    return {"by_zone": zone_stats, "by_education": education_stats}


@router.get("/{farmer_id}/policy", response_model=FarmerPolicyResponse)
def farmer_policy(
    farmer_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
) -> FarmerPolicyResponse:
    policy = (
        db.query(InsurancePolicy)
        .filter(and_(InsurancePolicy.farmer_id == farmer_id, InsurancePolicy.status == "active"))
        .order_by(InsurancePolicy.id.desc())
        .first()
    )
    if not policy:
        raise HTTPException(status_code=404, detail="Active policy not found")

    return FarmerPolicyResponse(
        id=policy.id,
        farmer_id=policy.farmer_id,
        zone=policy.zone,
        crop=policy.crop,
        premium_zwl=policy.premium_zwl,
        payout_zwl=policy.payout_zwl,
        trigger_spei=policy.trigger_spei,
        loss_ratio=policy.loss_ratio,
        season=policy.season,
        status=policy.status,
    )


@router.post("/{farmer_id}/claim")
def submit_claim(
    farmer_id: int,
    payload: ClaimRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")

    claim = InsurancePolicy(
        farmer_id=farmer_id,
        zone=farmer.zone,
        crop="Maize",
        premium_zwl=0.0,
        payout_zwl=0.0,
        trigger_spei=-1.0,
        loss_ratio=0.0,
        season=payload.season,
        status="claimed",
    )
    db.add(claim)
    db.commit()
    db.refresh(claim)

    return {
        "message": "Claim created",
        "claim_id": claim.id,
        "farmer_id": farmer_id,
        "season": payload.season,
        "reported_yield": payload.reported_yield,
        "notes": payload.notes,
    }
