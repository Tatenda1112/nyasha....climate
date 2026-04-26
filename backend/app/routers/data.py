from __future__ import annotations

from io import StringIO
from typing import Any

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.models import ClimateRecord, Farmer, InsurancePolicy
from app.db.seed import run_seed
from app.db.session import get_db
from app.routers.auth import get_current_user

router = APIRouter()


class CsvUploadRequest(BaseModel):
    filename: str
    csv_text: str


def _normalize(name: str) -> str:
    return "".join(ch for ch in name.strip().lower() if ch.isalnum() or ch == "_")


def _read_csv(payload: CsvUploadRequest) -> pd.DataFrame:
    if not payload.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported")
    try:
        return pd.read_csv(StringIO(payload.csv_text))
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=400, detail=f"Invalid CSV: {exc}") from exc


def _to_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if value is None:
        return False
    text = str(value).strip().lower()
    return text in {"1", "true", "yes", "y"}


def _map_climate_df(df: pd.DataFrame) -> list[dict[str, Any]]:
    aliases = {
        "year": ["year"],
        "zone": ["zone"],
        "crop": ["crop"],
        "rainfall_mm": ["rainfall_mm", "rainfallmm"],
        "temperature_c": ["temperature_c", "temperaturec"],
        "drought_spei": ["drought_spei", "droughtspei", "spei"],
        "yield_tonnes_ha": ["yield_tonnes_ha", "yieldtonnesha", "yield"],
        "premium_zwl": ["premium_zwl", "premiumzwl"],
        "payout_zwl": ["payout_zwl", "payoutzwl"],
        "basis_risk": ["basis_risk", "basisrisk"],
    }

    normalized_cols = {_normalize(c): c for c in df.columns}

    resolved: dict[str, str] = {}
    for target, candidates in aliases.items():
        for candidate in candidates:
            if candidate in normalized_cols:
                resolved[target] = normalized_cols[candidate]
                break

    missing = [k for k in aliases if k not in resolved]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing climate columns: {missing}")

    mapped = []
    for _, row in df.iterrows():
        mapped.append(
            {
                "year": int(row[resolved["year"]]),
                "zone": str(row[resolved["zone"]]).strip(),
                "crop": str(row[resolved["crop"]]).strip(),
                "rainfall_mm": float(row[resolved["rainfall_mm"]]),
                "temperature_c": float(row[resolved["temperature_c"]]),
                "drought_spei": float(row[resolved["drought_spei"]]),
                "yield_tonnes_ha": float(row[resolved["yield_tonnes_ha"]]),
                "premium_zwl": float(row[resolved["premium_zwl"]]),
                "payout_zwl": float(row[resolved["payout_zwl"]]),
                "basis_risk": float(row[resolved["basis_risk"]]),
            }
        )
    return mapped


def _map_farmers_df(df: pd.DataFrame) -> list[dict[str, Any]]:
    normalized_cols = {_normalize(c): c for c in df.columns}

    zone_col = normalized_cols.get("zone")
    age_col = normalized_cols.get("age")
    edu_col = normalized_cols.get("education") or normalized_cols.get("education_level")
    adoption_col = normalized_cols.get("insurance_adoption") or normalized_cols.get("adopted_insurance")
    trust_col = normalized_cols.get("trust_insurer") or normalized_cols.get("trust_score")
    awareness_col = normalized_cols.get("climate_awareness")
    name_col = normalized_cols.get("name")
    id_col = normalized_cols.get("farmerid")
    farm_size_col = normalized_cols.get("farm_size_ha") or normalized_cols.get("farmsizeha")

    required_missing = []
    for key, col in {
        "zone": zone_col,
        "age": age_col,
        "adoption": adoption_col,
        "trust": trust_col,
        "awareness": awareness_col,
    }.items():
        if col is None:
            required_missing.append(key)
    if required_missing:
        raise HTTPException(status_code=400, detail=f"Missing farmer columns: {required_missing}")

    mapped = []
    for _, row in df.iterrows():
        fid = int(row[id_col]) if id_col and pd.notna(row[id_col]) else None
        name_value = str(row[name_col]).strip() if name_col and pd.notna(row[name_col]) else f"Farmer {fid if fid is not None else len(mapped)+1}"
        education = "Secondary"
        if edu_col and pd.notna(row[edu_col]):
            education = str(row[edu_col]).strip().title() or "Secondary"
        if education not in {"Primary", "Secondary", "Tertiary"}:
            education = "Secondary"

        farm_size = float(row[farm_size_col]) if farm_size_col and pd.notna(row[farm_size_col]) else 1.5

        mapped.append(
            {
                "name": name_value,
                "zone": str(row[zone_col]).strip(),
                "farm_size_ha": float(farm_size),
                "education_level": education,
                "adopted_insurance": _to_bool(row[adoption_col]),
                "trust_score": float(row[trust_col]),
                "climate_awareness": float(row[awareness_col]),
                "age": int(row[age_col]),
            }
        )
    return mapped


@router.post("/upload/climate")
def upload_climate_csv(
    payload: CsvUploadRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    df = _read_csv(payload)
    records = _map_climate_df(df)

    db.query(ClimateRecord).delete()
    for row in records:
        db.add(ClimateRecord(**row))
    db.commit()
    return {"message": "Climate dataset uploaded", "rows": len(records)}


@router.post("/upload/farmers")
def upload_farmers_csv(
    payload: CsvUploadRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    df = _read_csv(payload)
    records = _map_farmers_df(df)

    db.query(Farmer).delete()
    for row in records:
        db.add(Farmer(**row))
    db.commit()
    return {"message": "Farmers dataset uploaded", "rows": len(records)}


@router.post("/upload/policies")
def upload_policies_csv(
    payload: CsvUploadRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    df = _read_csv(payload)
    required = {
        "farmer_id",
        "zone",
        "crop",
        "premium_zwl",
        "payout_zwl",
        "trigger_spei",
        "loss_ratio",
        "season",
        "status",
    }
    normalized_cols = {_normalize(c): c for c in df.columns}
    missing = [c for c in required if c not in normalized_cols]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing policy columns: {missing}")

    db.query(InsurancePolicy).delete()
    for _, row in df.iterrows():
        db.add(
            InsurancePolicy(
                farmer_id=int(row[normalized_cols["farmer_id"]]),
                zone=str(row[normalized_cols["zone"]]).strip(),
                crop=str(row[normalized_cols["crop"]]).strip(),
                premium_zwl=float(row[normalized_cols["premium_zwl"]]),
                payout_zwl=float(row[normalized_cols["payout_zwl"]]),
                trigger_spei=float(row[normalized_cols["trigger_spei"]]),
                loss_ratio=float(row[normalized_cols["loss_ratio"]]),
                season=str(row[normalized_cols["season"]]).strip(),
                status=str(row[normalized_cols["status"]]).strip(),
            )
        )
    db.commit()
    return {"message": "Policies dataset uploaded", "rows": len(df)}


@router.post("/reset")
def reset_all_data(_: dict = Depends(get_current_user)):
    counts = run_seed()
    return {
        "message": "All results reset successfully to seeded baseline data.",
        "counts": counts,
    }
