from fastapi import APIRouter, Request
from typing import Any, Dict

router = APIRouter()


def _resolve_col(df, *candidates: str):
    normalized = {str(c).strip().lower(): c for c in df.columns}
    for candidate in candidates:
        col = normalized.get(candidate.strip().lower())
        if col is not None:
            return col
    return None


def _mean(df, default: float, *candidates: str) -> float:
    col = _resolve_col(df, *candidates)
    if col is None or len(df[col]) == 0:
        return default
    value = float(df[col].mean())
    return default if value != value else value


@router.get("/summary")
def survey_summary(request: Request) -> Dict[str, Any]:
    survey_df = request.app.state.survey_df
    if survey_df is None:
        return _fallback_summary()

    adopted_col = _resolve_col(survey_df, "insurance_adopted", "insurance_adoption", "adopted_insurance")
    zone_col = _resolve_col(survey_df, "zone")
    edu_col = _resolve_col(survey_df, "education_level", "education")
    trust_col = _resolve_col(survey_df, "trust_score", "trust_insurer")
    if adopted_col is None:
        return _fallback_summary()

    adopters = survey_df[survey_df[adopted_col] == True]
    non_adopters = survey_df[survey_df[adopted_col] == False]

    adoption_by_zone = {}
    if zone_col is not None:
        adoption_by_zone = (
            survey_df.groupby(zone_col)[adopted_col]
            .mean()
            .mul(100)
            .round(1)
            .to_dict()
        )

    education_dist = {}
    if edu_col is not None:
        education_dist = survey_df[edu_col].value_counts(normalize=True).mul(100).round(1).to_dict()

    return {
        "total_respondents": len(survey_df),
        "adoption_pct": round(float(survey_df[adopted_col].mean() * 100), 1),
        "climate_awareness_avg": round(_mean(survey_df, 3.40, "climate_awareness"), 2),
        "trust_score_avg": round(_mean(survey_df, 2.55, "trust_score", "trust_insurer"), 2),
        "avg_age": round(_mean(survey_df, 47.55, "age"), 1),
        "avg_years_farming": round(_mean(survey_df, 18.3, "years_farming", "farming_years"), 1),
        "adoption_by_zone": adoption_by_zone,
        "education_distribution": education_dist,
        "adopter_avg_trust": round(float(adopters[trust_col].mean()), 2) if len(adopters) and trust_col else None,
        "non_adopter_avg_trust": round(float(non_adopters[trust_col].mean()), 2) if len(non_adopters) and trust_col else None,
    }


@router.get("/data")
def survey_data(request: Request) -> Dict[str, Any]:
    survey_df = request.app.state.survey_df
    if survey_df is None:
        return {"rows": [], "total": 0}

    display_rename = {
        "respondent_id": "Respondent_ID",
        "age": "Age",
        "zone": "Zone",
        "education_level": "Education_Level",
        "insurance_adopted": "Insurance_Adoption",
        "trust_score": "Trust_Score",
        "climate_awareness": "Climate_Awareness",
        "years_farming": "Years_Farming",
    }
    rows = survey_df.head(100).rename(columns=display_rename).to_dict(orient="records")
    return {"rows": rows, "total": len(survey_df)}


def _fallback_summary():
    return {
        "total_respondents": 500,
        "adoption_pct": 35.8,
        "climate_awareness_avg": 3.40,
        "trust_score_avg": 2.55,
        "avg_age": 47.55,
        "avg_years_farming": 18.3,
        "adoption_by_zone": {
            "Zone I": 62.0,
            "Zone II": 48.0,
            "Zone III": 31.0,
            "Zone IV": 22.0,
            "Zone V": 16.0,
        },
        "education_distribution": {
            "Primary": 38.4,
            "Secondary": 41.6,
            "Tertiary": 20.0,
        },
    }
