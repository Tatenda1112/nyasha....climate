from __future__ import annotations

from io import StringIO
import os
from typing import Any, Dict

import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from services.database import ARIMAXResult, DiagnosticTest, GLMResult, SessionLocal, SimulationLog, User
from services.dataframes import normalize_climate_df, normalize_policies_df, normalize_survey_df

router = APIRouter()
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
CLIMATE_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_climate.csv")
FARMERS_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_farmers.csv")
POLICIES_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_policies.csv")


def _save_snapshot(df: pd.DataFrame, path: str) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    df.to_csv(path, index=False)


def _remove_snapshot(path: str) -> None:
    if os.path.exists(path):
        os.remove(path)


class UploadPayload(BaseModel):
    filename: str
    csv_text: str


@router.post("/upload/climate")
def upload_climate_csv(body: UploadPayload, request: Request) -> Dict[str, Any]:
    try:
        try:
            df = pd.read_csv(StringIO(body.csv_text), sep=None, engine="python")
        except Exception:
            df = pd.read_csv(StringIO(body.csv_text))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid climate CSV: {exc}")

    normalized = normalize_climate_df(df)
    request.app.state.climate_df = normalized
    _save_snapshot(normalized, CLIMATE_SNAPSHOT)
    required = ["rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha"]
    missing = [col for col in required if col not in normalized.columns]
    usable_rows = len(
        normalized[required].apply(pd.to_numeric, errors="coerce").dropna()
    ) if not missing else 0
    return {
        "message": "Climate dataset uploaded",
        "rows": len(df),
        "filename": body.filename,
        "normalized_columns": list(normalized.columns),
        "missing_required_columns": missing,
        "usable_rows_for_models": usable_rows,
    }


@router.post("/upload/farmers")
def upload_farmers_csv(body: UploadPayload, request: Request) -> Dict[str, Any]:
    try:
        df = pd.read_csv(StringIO(body.csv_text))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid farmers CSV: {exc}")

    request.app.state.survey_df = normalize_survey_df(df)
    _save_snapshot(request.app.state.survey_df, FARMERS_SNAPSHOT)
    # Uploaded farmers become baseline; clear manual additions.
    request.app.state.manual_farmers = []
    return {"message": "Farmers dataset uploaded", "rows": len(df), "filename": body.filename}


@router.post("/upload/policies")
def upload_policies_csv(body: UploadPayload, request: Request) -> Dict[str, Any]:
    try:
        df = pd.read_csv(StringIO(body.csv_text))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid policies CSV: {exc}")

    request.app.state.policies_df = normalize_policies_df(df)
    _save_snapshot(request.app.state.policies_df, POLICIES_SNAPSHOT)
    return {"message": "Policies dataset uploaded", "rows": len(df), "filename": body.filename}


@router.post("/reset")
def reset_all_data(request: Request) -> Dict[str, Any]:
    # Reset all in-memory uploaded/manual data back to empty.
    request.app.state.manual_farmers = []
    request.app.state.policies_df = pd.DataFrame()
    request.app.state.climate_df = pd.DataFrame()
    request.app.state.survey_df = pd.DataFrame()
    _remove_snapshot(CLIMATE_SNAPSHOT)
    _remove_snapshot(FARMERS_SNAPSHOT)
    _remove_snapshot(POLICIES_SNAPSHOT)

    db = SessionLocal()
    try:
        simulations_deleted = db.query(SimulationLog).delete()
        glm_deleted = db.query(GLMResult).delete()
        diagnostics_deleted = db.query(DiagnosticTest).delete()
        arimax_deleted = db.query(ARIMAXResult).delete()
        users_count = db.query(User).count()
        db.commit()
    finally:
        db.close()

    climate_rows = len(request.app.state.climate_df)
    farmer_rows = len(request.app.state.survey_df)
    policy_rows = len(request.app.state.policies_df)

    return {
        "message": "Reset completed successfully.",
        "counts": {
            "climate_records": climate_rows,
            "farmers": farmer_rows,
            "insurance_policies": policy_rows,
            "users": users_count,
            "simulations_deleted": simulations_deleted,
            "glm_deleted": glm_deleted,
            "diagnostics_deleted": diagnostics_deleted,
            "arimax_deleted": arimax_deleted,
        },
    }
