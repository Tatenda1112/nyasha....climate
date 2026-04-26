from __future__ import annotations

ZONE_BASE_PREMIUM = {
    "Zone I": 7533,
    "Zone II": 9306,
    "Zone III": 10929,
    "Zone IV": 13572,
    "Zone V": 13902,
}

CROP_FACTOR = {
    "Maize": 1.0,
    "Sorghum": 0.92,
    "Millet": 0.88,
}

ZONE_BASIS_RISK = {
    "Zone I": 0.39,
    "Zone II": 0.35,
    "Zone III": 0.35,
    "Zone IV": 0.39,
    "Zone V": 0.37,
}

ZONE_TRIGGER = {
    "Zone I": -0.8,
    "Zone II": -0.9,
    "Zone III": -1.0,
    "Zone IV": -1.1,
    "Zone V": -1.2,
}


def calculate_premium(zone: str, crop: str, farm_size_ha: float) -> dict[str, float]:
    base = ZONE_BASE_PREMIUM.get(zone, 11049)
    crop_factor = CROP_FACTOR.get(crop, 1.0)
    size_factor = max(0.7, min(2.5, farm_size_ha / 2.0))

    recommended = base * crop_factor * size_factor
    coverage = recommended * 2.1

    return {
        "recommended_premium": round(recommended, 2),
        "coverage_amount": round(coverage, 2),
        "trigger_spei": ZONE_TRIGGER.get(zone, -1.0),
        "basis_risk": ZONE_BASIS_RISK.get(zone, 0.37),
    }
