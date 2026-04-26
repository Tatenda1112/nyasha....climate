from __future__ import annotations

import re
from typing import Any

import pandas as pd


def normalize_key(name: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", str(name).strip().lower())
    return re.sub(r"_+", "_", cleaned).strip("_")


def to_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if value is None:
        return False
    if isinstance(value, (int, float)):
        return value != 0
    text = str(value).strip().lower()
    return text in {"1", "true", "yes", "y", "t"}


def _rename_with_aliases(df: pd.DataFrame, aliases: dict[str, list[str]]) -> pd.DataFrame:
    normalized = {normalize_key(c): c for c in df.columns}
    rename_map: dict[str, str] = {}
    for target, candidates in aliases.items():
        for candidate in candidates:
            actual = normalized.get(normalize_key(candidate))
            if actual:
                rename_map[actual] = target
                break
    if not rename_map:
        return df.copy()
    return df.rename(columns=rename_map).copy()


def _infer_column(df: pd.DataFrame, target: str) -> str | None:
    normalized = {normalize_key(c): c for c in df.columns}
    keys = list(normalized.keys())

    def first_match(patterns: list[str]) -> str | None:
        for key in keys:
            if all(token in key for token in patterns):
                return normalized[key]
        return None

    if target == "yield_tonnes_ha":
        return first_match(["yield"]) or first_match(["production"]) or first_match(["harvest"])
    if target == "rainfall_mm":
        return first_match(["rain"]) or first_match(["precip"])
    if target == "temperature_c":
        return first_match(["temp"]) or first_match(["temperature"])
    if target == "drought_spei":
        return first_match(["spei"]) or first_match(["drought"])
    if target == "year":
        return first_match(["year"]) or first_match(["season"])
    if target == "zone":
        return first_match(["zone"]) or first_match(["region"])
    if target == "crop":
        return first_match(["crop"]) or first_match(["commodity"])
    if target == "premium_zwl":
        return first_match(["premium"])
    if target == "payout_zwl":
        return first_match(["payout"]) or first_match(["claim"])
    if target == "basis_risk":
        return first_match(["basis", "risk"]) or first_match(["index", "risk"])
    return None


def _fill_missing_core_columns(df: pd.DataFrame, wanted: list[str]) -> pd.DataFrame:
    out = df.copy()
    for target in wanted:
        if target in out.columns:
            continue
        inferred = _infer_column(out, target)
        if inferred and inferred in out.columns:
            out = out.rename(columns={inferred: target})
    return out


def normalize_climate_df(df: pd.DataFrame) -> pd.DataFrame:
    aliases = {
        "year": ["year", "season_year", "observation_year"],
        "zone": ["zone", "agro_zone", "climate_zone", "region"],
        "crop": ["crop", "crop_type", "commodity"],
        "rainfall_mm": ["rainfall_mm", "rainfallmm", "rainfall", "precipitation_mm", "total_rainfall_mm"],
        "temperature_c": ["temperature_c", "temperaturec", "temperature", "temp_c", "mean_temperature_c", "avg_temperature_c"],
        "drought_spei": ["drought_spei", "droughtspei", "spei", "spei_index", "drought_index"],
        "yield_tonnes_ha": ["yield_tonnes_ha", "yieldtonnesha", "yield", "yield_t_ha", "yield_tonnes_per_ha", "yield_per_ha", "production_t_ha"],
        "premium_zwl": ["premium_zwl", "premiumzwl", "premium", "premium_amount"],
        "payout_zwl": ["payout_zwl", "payoutzwl", "payout", "claim_payout", "claim_amount"],
        "basis_risk": ["basis_risk", "basisrisk", "index_basis_risk"],
    }
    out = _rename_with_aliases(df, aliases)
    out = _fill_missing_core_columns(
        out,
        ["year", "zone", "crop", "rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha", "premium_zwl", "payout_zwl", "basis_risk"],
    )
    for col in ["year", "rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha", "premium_zwl", "payout_zwl", "basis_risk"]:
        if col in out.columns:
            out[col] = pd.to_numeric(out[col], errors="coerce")
    if "zone" in out.columns:
        out["zone"] = out["zone"].astype(str).str.strip().replace(
            {
                "I": "Zone I",
                "II": "Zone II",
                "III": "Zone III",
                "IV": "Zone IV",
                "V": "Zone V",
            }
        )
        mask = ~out["zone"].str.lower().str.startswith("zone")
        out.loc[mask, "zone"] = "Zone " + out.loc[mask, "zone"].astype(str)
    if "crop" in out.columns:
        out["crop"] = out["crop"].astype(str).str.strip().str.title()
    return out


def normalize_survey_df(df: pd.DataFrame) -> pd.DataFrame:
    aliases = {
        "respondent_id": ["respondent_id", "respondentid", "id", "farmer_id", "farmerid"],
        "age": ["age"],
        "zone": ["zone"],
        "education_level": ["education_level", "education"],
        "insurance_adopted": ["insurance_adopted", "insurance_adoption", "adopted_insurance", "adoption"],
        "trust_score": ["trust_score", "trust_insurer", "trust"],
        "climate_awareness": ["climate_awareness", "awareness"],
        "years_farming": ["years_farming", "farming_years", "yearsfarming"],
        "farm_size_ha": ["farm_size_ha", "farm_size", "farmsizeha"],
    }
    out = _rename_with_aliases(df, aliases)
    for col in ["age", "trust_score", "climate_awareness", "years_farming", "farm_size_ha"]:
        if col in out.columns:
            out[col] = pd.to_numeric(out[col], errors="coerce")
    if "insurance_adopted" in out.columns:
        out["insurance_adopted"] = out["insurance_adopted"].apply(to_bool)
    return out


def normalize_policies_df(df: pd.DataFrame) -> pd.DataFrame:
    aliases = {
        "policy_id": ["policy_id", "policyid", "id"],
        "zone": ["zone"],
        "crop": ["crop"],
        "premium_zwl": ["premium_zwl", "premiumzwl", "premium", "premium_amount"],
        "payout_zwl": ["payout_zwl", "payoutzwl", "payout", "claim_payout", "claim_amount"],
        "rainfall_mm": ["rainfall_mm", "rainfall", "rainfallmm"],
        "temperature_c": ["temperature_c", "temperature", "temperaturec"],
        "drought_spei": ["drought_spei", "spei", "droughtspei"],
        "trigger_met": ["trigger_met", "triggered", "payout_triggered"],
        "insured": ["insured", "is_insured", "active_policy"],
    }
    out = _rename_with_aliases(df, aliases)
    for col in ["premium_zwl", "payout_zwl", "rainfall_mm", "temperature_c", "drought_spei"]:
        if col in out.columns:
            out[col] = pd.to_numeric(out[col], errors="coerce")
    for col in ["trigger_met", "insured"]:
        if col in out.columns:
            out[col] = out[col].apply(to_bool)
    return out
