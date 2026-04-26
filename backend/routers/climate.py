from fastapi import APIRouter, Request, Query
from typing import Any, Dict, List

from routers.zones import ZONE_STATIC

router = APIRouter()


def _has_columns(df, required: list[str]) -> bool:
    return df is not None and all(col in df.columns for col in required)


@router.get("/zones")
def get_zones() -> List[Dict[str, Any]]:
    return [
        {
            "name": zone,
            "rainfall_range": _rainfall_range_label(zone),
            "description": f"{zone} agro-ecological region",
            "risk_level": data["risk_level"],
        }
        for zone, data in ZONE_STATIC.items()
    ]


@router.get("/zone-stats")
def get_zone_stats(request: Request) -> List[Dict[str, Any]]:
    climate_df = request.app.state.climate_df
    rows: List[Dict[str, Any]] = []
    has_climate = _has_columns(climate_df, ["zone", "rainfall_mm", "yield_tonnes_ha", "basis_risk"])
    for zone, data in ZONE_STATIC.items():
        if has_climate:
            zdf = climate_df[climate_df["zone"] == zone]
            if len(zdf) > 0:
                rows.append(
                    {
                        "zone": zone,
                        "avg_rainfall_mm": round(float(zdf["rainfall_mm"].mean()), 2),
                        "avg_yield_t_ha": round(float(zdf["yield_tonnes_ha"].mean()), 2),
                        "avg_basis_risk": round(float(zdf["basis_risk"].mean()), 2),
                    }
                )
                continue

        rows.append(
            {
                "zone": zone,
                "avg_rainfall_mm": 0,
                "avg_yield_t_ha": 0,
                "avg_basis_risk": 0,
            }
        )
    return rows


@router.get("/data")
def get_climate_data(
    request: Request,
    zone: str = Query("III"),
    crop: str | None = Query(None),
    year_from: int = Query(2000),
    year_to: int = Query(2024),
) -> List[Dict[str, Any]]:
    climate_df = request.app.state.climate_df
    if not _has_columns(climate_df, ["zone", "year", "rainfall_mm", "temperature_c", "drought_spei", "yield_tonnes_ha"]):
        return []

    normalized_zone = _normalize_zone(zone)
    zdf = climate_df[climate_df["zone"] == normalized_zone].copy()
    if crop and "crop" in zdf.columns:
        zdf = zdf[zdf["crop"].astype(str).str.strip().str.lower() == crop.strip().lower()]
    zdf = zdf[(zdf["year"] >= year_from) & (zdf["year"] <= year_to)]
    zdf = zdf.sort_values("year")

    return [
        {
            "year": int(row["year"]),
            "rainfall_mm": round(float(row["rainfall_mm"]), 2),
            "temperature_c": round(float(row["temperature_c"]), 2),
            "drought_spei": round(float(row["drought_spei"]), 3),
            "yield_tonnes_ha": round(float(row["yield_tonnes_ha"]), 3),
        }
        for _, row in zdf.iterrows()
    ]


def _normalize_zone(zone: str) -> str:
    zone = (zone or "").strip()
    if not zone:
        return "Zone III"
    if zone.lower().startswith("zone"):
        return zone.replace("  ", " ")
    return f"Zone {zone}"


def _rainfall_range_label(zone: str) -> str:
    if zone == "Zone I":
        return "> 800mm"
    if zone == "Zone II":
        return "650-850mm"
    if zone == "Zone III":
        return "500-650mm"
    if zone == "Zone IV":
        return "400-500mm"
    return "< 400mm"
