from __future__ import annotations

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, Query
from sqlalchemy import and_
from sqlalchemy.orm import Session

from app.db.models import ClimateRecord
from app.db.session import get_db
from app.routers.auth import get_current_user
from app.schemas.climate import ClimateDataPoint, ClimateZone, CorrelationResponse

router = APIRouter()


def normalize_zone(zone: str) -> str:
    zone = zone.strip()
    if zone.lower().startswith("zone"):
        return zone.replace("  ", " ")
    return f"Zone {zone}"


@router.get("/zones", response_model=list[ClimateZone])
def get_zones(_: dict = Depends(get_current_user)) -> list[ClimateZone]:
    return [
        ClimateZone(name="Zone I", rainfall_range="> 800mm", description="High rainfall highland zone.", risk_level="Low"),
        ClimateZone(name="Zone II", rainfall_range="650-850mm", description="Moderate-high rainfall mixed farming zone.", risk_level="Low"),
        ClimateZone(name="Zone III", rainfall_range="500-650mm", description="Transitional semi-intensive zone.", risk_level="Medium"),
        ClimateZone(name="Zone IV", rainfall_range="400-500mm", description="Dry semi-arid zone with drought pressure.", risk_level="High"),
        ClimateZone(name="Zone V", rainfall_range="< 400mm", description="Arid low-rainfall zone.", risk_level="Critical"),
    ]


@router.get("/data", response_model=list[ClimateDataPoint])
def get_climate_data(
    zone: str = Query("III"),
    year_from: int = Query(2000),
    year_to: int = Query(2024),
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
) -> list[ClimateDataPoint]:
    normalized = normalize_zone(zone)
    rows = (
        db.query(ClimateRecord)
        .filter(
            and_(
                ClimateRecord.zone == normalized,
                ClimateRecord.year >= year_from,
                ClimateRecord.year <= year_to,
            )
        )
        .order_by(ClimateRecord.year.asc())
        .all()
    )

    return [
        ClimateDataPoint(
            year=row.year,
            rainfall_mm=row.rainfall_mm,
            temperature_c=row.temperature_c,
            drought_spei=row.drought_spei,
            yield_tonnes_ha=row.yield_tonnes_ha,
        )
        for row in rows
    ]


@router.get("/correlation", response_model=CorrelationResponse)
def get_correlation(
    zone: str = Query("III"), db: Session = Depends(get_db), _: dict = Depends(get_current_user)
) -> CorrelationResponse:
    normalized = normalize_zone(zone)
    records = db.query(ClimateRecord).filter(ClimateRecord.zone == normalized).all()

    df = pd.DataFrame(
        [
            {
                "rainfall": r.rainfall_mm,
                "temperature": r.temperature_c,
                "spei": r.drought_spei,
                "yield": r.yield_tonnes_ha,
            }
            for r in records
        ]
    )
    if df.empty:
        matrix = np.eye(4).tolist()
    else:
        matrix = df.corr(numeric_only=True).round(4).values.tolist()

    return CorrelationResponse(matrix=matrix, variables=["rainfall", "temperature", "spei", "yield"])


@router.get("/zone-stats")
def zone_stats(db: Session = Depends(get_db), _: dict = Depends(get_current_user)):
    zones = ["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"]
    results = []
    for zone in zones:
        rows = db.query(ClimateRecord).filter(ClimateRecord.zone == zone).all()
        if not rows:
            results.append(
                {
                    "zone": zone,
                    "avg_rainfall_mm": 0.0,
                    "avg_yield_t_ha": 0.0,
                    "avg_basis_risk": 0.0,
                }
            )
            continue
        results.append(
            {
                "zone": zone,
                "avg_rainfall_mm": round(sum(r.rainfall_mm for r in rows) / len(rows), 2),
                "avg_yield_t_ha": round(sum(r.yield_tonnes_ha for r in rows) / len(rows), 2),
                "avg_basis_risk": round(sum(r.basis_risk for r in rows) / len(rows), 2),
            }
        )
    return results
