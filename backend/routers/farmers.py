from __future__ import annotations

from typing import Any, Dict, List

import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from services.dataframes import to_bool

router = APIRouter()


class FarmerCreateRequest(BaseModel):
    name: str = Field(min_length=1)
    zone: str
    farm_size_ha: float = Field(gt=0)
    education_level: str
    adopted_insurance: bool
    trust_score: float
    climate_awareness: float
    age: int = Field(gt=0)


def _base_fallback_rows() -> List[Dict[str, Any]]:
    return [
        {"name": "Tawanda Moyo", "zone": "Zone I", "age": 38, "education_level": "Secondary", "adopted_insurance": True, "trust_score": 3.2, "climate_awareness": 4.1, "farm_size_ha": 2.0},
        {"name": "Nyasha Dube", "zone": "Zone II", "age": 45, "education_level": "Primary", "adopted_insurance": True, "trust_score": 2.9, "climate_awareness": 3.8, "farm_size_ha": 1.4},
        {"name": "Rudo Chikore", "zone": "Zone III", "age": 41, "education_level": "Secondary", "adopted_insurance": False, "trust_score": 2.2, "climate_awareness": 3.4, "farm_size_ha": 1.8},
        {"name": "Simba Ncube", "zone": "Zone IV", "age": 50, "education_level": "Primary", "adopted_insurance": False, "trust_score": 1.9, "climate_awareness": 2.8, "farm_size_ha": 1.1},
        {"name": "Memory Zhou", "zone": "Zone V", "age": 47, "education_level": "Primary", "adopted_insurance": False, "trust_score": 1.7, "climate_awareness": 2.6, "farm_size_ha": 0.9},
        {"name": "Tatenda Chuma", "zone": "Zone III", "age": 34, "education_level": "Tertiary", "adopted_insurance": True, "trust_score": 3.1, "climate_awareness": 4.2, "farm_size_ha": 2.3},
    ]


def _ensure_manual_store(request: Request) -> List[Dict[str, Any]]:
    if not hasattr(request.app.state, "manual_farmers"):
        request.app.state.manual_farmers = []
    return request.app.state.manual_farmers


def _build_rows(request: Request) -> List[Dict[str, Any]]:
    manual_rows = _ensure_manual_store(request)
    survey_df = getattr(request.app.state, "survey_df", None)

    rows: List[Dict[str, Any]] = []
    if survey_df is not None and len(survey_df) > 0:
        head = survey_df.head(200).copy()
        normalized_cols = {str(c).strip().lower(): c for c in head.columns}
        for idx, row in enumerate(head.to_dict(orient="records"), start=1):
            def pick(*keys: str, default: Any = None):
                for key in keys:
                    col = normalized_cols.get(key.lower())
                    if col in row:
                        return row.get(col, default)
                return default

            rows.append(
                {
                    "id": idx,
                    "name": f"Farmer {idx}",
                    "zone": pick("zone", default="Zone III"),
                    "age": int(pick("age", default=40)),
                    "education_level": pick("education_level", "education", default="Secondary"),
                    "adopted_insurance": to_bool(pick("insurance_adopted", "insurance_adoption", "adopted_insurance", default=False)),
                    "trust_score": float(pick("trust_score", "trust_insurer", default=2.5)),
                    "climate_awareness": float(pick("climate_awareness", default=3.0)),
                    "farm_size_ha": float(pick("farm_size_ha", "farm_size", default=1.5)),
                }
            )
    else:
        for idx, row in enumerate(_base_fallback_rows(), start=1):
            rows.append({"id": idx, **row})

    next_id = len(rows) + 1
    for item in manual_rows:
        rows.append({"id": next_id, **item})
        next_id += 1

    return rows


@router.get("")
def get_farmers(
    request: Request,
    page: int = 1,
    size: int = 20,
    zone: str = "",
    education: str = "",
) -> Dict[str, Any]:
    if page < 1 or size < 1:
        raise HTTPException(status_code=400, detail="Invalid pagination params")

    rows = _build_rows(request)
    if zone:
        rows = [r for r in rows if r["zone"] == zone]
    if education:
        rows = [r for r in rows if r["education_level"] == education]

    total = len(rows)
    start = (page - 1) * size
    end = start + size
    items = rows[start:end]
    return {"items": items, "total": total, "page": page, "size": size}


@router.get("/adoption-stats")
def adoption_stats(request: Request) -> Dict[str, Any]:
    rows = _build_rows(request)
    df = pd.DataFrame(rows)
    if df.empty:
        return {"by_zone": [], "by_education": []}

    by_zone = (
        df.groupby("zone")["adopted_insurance"]
        .mean()
        .mul(100)
        .round(1)
        .reset_index()
        .rename(columns={"adopted_insurance": "adoption_rate"})
        .to_dict(orient="records")
    )
    by_education = (
        df.groupby("education_level")["adopted_insurance"]
        .mean()
        .mul(100)
        .round(1)
        .reset_index()
        .rename(columns={"adopted_insurance": "adoption_rate"})
        .to_dict(orient="records")
    )
    return {"by_zone": by_zone, "by_education": by_education}


@router.post("")
def create_farmer(body: FarmerCreateRequest, request: Request) -> Dict[str, Any]:
    manual_rows = _ensure_manual_store(request)
    manual_rows.append(body.model_dump())
    return {"message": "Farmer created", "created": body.model_dump()}
