from fastapi import APIRouter, Request, HTTPException
from typing import Any, Dict, List

router = APIRouter()

ZONE_STATIC = {
    "Zone I": {
        "risk_level": "Low",
        "weather_station_density": 4.2,
        "data_quality_score": 0.91,
        "loss_ratio": 0.34,
        "sustainability_status": "Sustainable",
        "claim_frequency": 0.08,
        "avg_rainfall": 812.0,
        "avg_yield": 4.21,
        "avg_basis_risk": 0.18,
        "avg_premium_zwl": 920.0,
        "avg_payout_zwl": 312.8,
        "total_premiums": 69000.0,
        "total_payouts": 23460.0,
    },
    "Zone II": {
        "risk_level": "Moderate",
        "weather_station_density": 3.1,
        "data_quality_score": 0.83,
        "loss_ratio": 0.69,
        "sustainability_status": "Marginal",
        "claim_frequency": 0.22,
        "avg_rainfall": 621.0,
        "avg_yield": 3.12,
        "avg_basis_risk": 0.28,
        "avg_premium_zwl": 1080.0,
        "avg_payout_zwl": 745.2,
        "total_premiums": 81000.0,
        "total_payouts": 55890.0,
    },
    "Zone III": {
        "risk_level": "High",
        "weather_station_density": 2.4,
        "data_quality_score": 0.74,
        "loss_ratio": 1.29,
        "sustainability_status": "Unsustainable",
        "claim_frequency": 0.41,
        "avg_rainfall": 468.0,
        "avg_yield": 2.08,
        "avg_basis_risk": 0.39,
        "avg_premium_zwl": 1230.0,
        "avg_payout_zwl": 1587.0,
        "total_premiums": 92250.0,
        "total_payouts": 119025.0,
    },
    "Zone IV": {
        "risk_level": "Very High",
        "weather_station_density": 1.8,
        "data_quality_score": 0.65,
        "loss_ratio": 1.89,
        "sustainability_status": "Critical",
        "claim_frequency": 0.61,
        "avg_rainfall": 341.0,
        "avg_yield": 1.33,
        "avg_basis_risk": 0.52,
        "avg_premium_zwl": 1490.0,
        "avg_payout_zwl": 2816.1,
        "total_premiums": 111750.0,
        "total_payouts": 211207.5,
    },
    "Zone V": {
        "risk_level": "Critical",
        "weather_station_density": 1.1,
        "data_quality_score": 0.54,
        "loss_ratio": 2.21,
        "sustainability_status": "Critical",
        "claim_frequency": 0.78,
        "avg_rainfall": 224.0,
        "avg_yield": 0.91,
        "avg_basis_risk": 0.63,
        "avg_premium_zwl": 1820.0,
        "avg_payout_zwl": 4022.2,
        "total_premiums": 136500.0,
        "total_payouts": 301665.0,
    },
}


def _sustainability_from_loss_ratio(loss_ratio: float) -> str:
    if loss_ratio < 0.7:
        return "Sustainable"
    if loss_ratio < 1.0:
        return "Marginal"
    if loss_ratio < 1.5:
        return "Unsustainable"
    return "Critical"


@router.get("")
def get_all_zones(request: Request) -> List[Dict[str, Any]]:
    climate_df = request.app.state.climate_df
    result = []

    for zone_name, static in ZONE_STATIC.items():
        entry = {"zone": zone_name, **static}

        if climate_df is not None:
            zdf = climate_df[climate_df["zone"] == zone_name]
            if len(zdf) > 0:
                entry["avg_rainfall"] = round(float(zdf["rainfall_mm"].mean()), 1)
                entry["avg_yield"] = round(float(zdf["yield_tonnes_ha"].mean()), 2)
                entry["avg_basis_risk"] = round(float(zdf["basis_risk"].mean()), 3)
                total_premiums = float(zdf["premium_zwl"].sum())
                total_payouts = float(zdf["payout_zwl"].sum())
                loss_ratio = 0.0 if total_premiums <= 0 else total_payouts / total_premiums
                entry["total_premiums"] = round(total_premiums, 2)
                entry["total_payouts"] = round(total_payouts, 2)
                entry["loss_ratio"] = round(loss_ratio, 2)
                entry["sustainability_status"] = _sustainability_from_loss_ratio(loss_ratio)
                entry["claim_frequency"] = round(float((zdf["payout_zwl"] > 0).mean()), 2)

        result.append(entry)

    return result


@router.get("/climate-trends")
def climate_trends(request: Request) -> Dict[str, Any]:
    climate_df = request.app.state.climate_df
    if climate_df is None:
        return {"error": "No data loaded"}

    trends = {}
    for zone in ZONE_STATIC.keys():
        zdf = climate_df[climate_df["zone"] == zone].groupby("year").agg(
            rainfall_mm=("rainfall_mm", "mean"),
            temperature_c=("temperature_c", "mean"),
            yield_tonnes_ha=("yield_tonnes_ha", "mean"),
        ).reset_index()
        trends[zone] = [
            {
                "year": int(row["year"]),
                "rainfall_mm": round(float(row["rainfall_mm"]), 1),
                "temperature_c": round(float(row["temperature_c"]), 2),
                "yield_tonnes_ha": round(float(row["yield_tonnes_ha"]), 3),
            }
            for _, row in zdf.iterrows()
        ]

    return {"trends": trends}


@router.get("/{zone_name}")
def get_zone(zone_name: str, request: Request) -> Dict[str, Any]:
    # URL-decode spaces (e.g. "Zone%20I" → "Zone I")
    zone_name = zone_name.replace("%20", " ")
    if zone_name not in ZONE_STATIC:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_name}' not found")

    climate_df = request.app.state.climate_df
    entry = {"zone": zone_name, **ZONE_STATIC[zone_name]}

    if climate_df is not None:
        zdf = climate_df[climate_df["zone"] == zone_name]

        # Time series by year
        ts = zdf.groupby("year").agg(
            rainfall_mm=("rainfall_mm", "mean"),
            yield_tonnes_ha=("yield_tonnes_ha", "mean"),
        ).reset_index()
        entry["time_series"] = [
            {"year": int(r["year"]), "rainfall_mm": round(float(r["rainfall_mm"]), 1), "yield_tonnes_ha": round(float(r["yield_tonnes_ha"]), 3)}
            for _, r in ts.iterrows()
        ]

        # Crop breakdown
        crop_breakdown = zdf.groupby("crop").agg(
            avg_yield=("yield_tonnes_ha", "mean"),
            avg_rainfall=("rainfall_mm", "mean"),
        ).reset_index()
        entry["crop_breakdown"] = [
            {"crop": r["crop"], "avg_yield": round(float(r["avg_yield"]), 3), "avg_rainfall": round(float(r["avg_rainfall"]), 1)}
            for _, r in crop_breakdown.iterrows()
        ]

    return entry
