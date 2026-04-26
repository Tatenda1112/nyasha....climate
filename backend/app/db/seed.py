from __future__ import annotations

import random
from dataclasses import dataclass

import numpy as np

from app.db.models import ClimateRecord, Farmer, InsurancePolicy, User
from app.db.session import Base, SessionLocal, engine
from app.routers.auth import get_password_hash


@dataclass(frozen=True)
class ZoneConfig:
    name: str
    rainfall: float
    temperature: float
    spei: float
    yield_t_ha: float
    premium: float
    payout: float
    basis_risk: float
    claim_freq: float


ZONE_CONFIGS = [
    ZoneConfig("Zone I", 1050, 22.5, -0.2, 3.75, 7533, 2553, 0.39, 0.08),
    ZoneConfig("Zone II", 850, 24.8, -0.5, 2.92, 9306, 6410, 0.35, 0.20),
    ZoneConfig("Zone III", 680, 26.5, -1.0, 2.14, 10929, 14059, 0.35, 0.44),
    ZoneConfig("Zone IV", 480, 28.5, -1.6, 1.88, 13572, 25635, 0.39, 0.80),
    ZoneConfig("Zone V", 280, 30.3, -2.0, 1.52, 13902, 30714, 0.37, 0.96),
]

CROPS = ["Maize", "Sorghum", "Millet"]
YEARS = list(range(2000, 2025))


def rescale(values: np.ndarray, target_mean: float, target_sd: float, min_val: float | None = None, max_val: float | None = None) -> np.ndarray:
    arr = values.copy().astype(float)
    current_sd = np.std(arr)
    if current_sd == 0:
        current_sd = 1.0
    arr = (arr - np.mean(arr)) / current_sd
    arr = arr * target_sd + target_mean

    if min_val is not None or max_val is not None:
        arr = np.clip(arr, min_val if min_val is not None else arr.min(), max_val if max_val is not None else arr.max())
        arr = arr - np.mean(arr) + target_mean

    return arr


def seed_climate_records(db):
    rng = np.random.default_rng(42)
    rows = []

    for zone in ZONE_CONFIGS:
        for crop in CROPS:
            crop_yield_adj = {"Maize": 0.15, "Sorghum": -0.05, "Millet": -0.1}[crop]
            crop_premium_adj = {"Maize": 1.0, "Sorghum": 0.93, "Millet": 0.88}[crop]

            for year in YEARS:
                year_rain_shift = ((year - 2012) / 12.0) * -15
                rainfall = rng.normal(zone.rainfall + year_rain_shift, 120)
                temperature = rng.normal(zone.temperature + ((year - 2000) * 0.03), 1.6)
                spei = rng.normal(zone.spei, 0.7)

                yield_value = zone.yield_t_ha + crop_yield_adj + (rainfall - zone.rainfall) * 0.0012 - (temperature - zone.temperature) * 0.03 + spei * 0.17 + rng.normal(0, 0.18)
                premium = rng.normal(zone.premium * crop_premium_adj, 850)

                trigger = spei <= -1.0
                payout = rng.normal(zone.payout, zone.payout * 0.12) if trigger and rng.random() < zone.claim_freq else 0.0
                basis_risk = np.clip(rng.normal(zone.basis_risk, 0.05), 0.11, 0.72)

                rows.append(
                    {
                        "year": year,
                        "zone": zone.name,
                        "crop": crop,
                        "rainfall_mm": rainfall,
                        "temperature_c": temperature,
                        "drought_spei": spei,
                        "yield_tonnes_ha": yield_value,
                        "premium_zwl": premium,
                        "payout_zwl": max(0.0, payout),
                        "basis_risk": basis_risk,
                    }
                )

    rainfall_vals = rescale(np.array([r["rainfall_mm"] for r in rows]), 569, 278)
    temp_vals = rescale(np.array([r["temperature_c"] for r in rows]), 26.68, 4.01)
    spei_vals = rescale(np.array([r["drought_spei"] for r in rows]), -0.97, 1.33)
    yield_vals = rescale(np.array([r["yield_tonnes_ha"] for r in rows]), 2.24, 0.84, 0.49, 5.16)
    premium_vals = rescale(np.array([r["premium_zwl"] for r in rows]), 11049, 3337)
    basis_vals = rescale(np.array([r["basis_risk"] for r in rows]), 0.37, 0.16, 0.11, 0.72)

    for i, row in enumerate(rows):
        db.add(
            ClimateRecord(
                year=row["year"],
                zone=row["zone"],
                crop=row["crop"],
                rainfall_mm=float(rainfall_vals[i]),
                temperature_c=float(temp_vals[i]),
                drought_spei=float(spei_vals[i]),
                yield_tonnes_ha=float(yield_vals[i]),
                premium_zwl=float(max(1500, premium_vals[i])),
                payout_zwl=float(row["payout_zwl"]),
                basis_risk=float(basis_vals[i]),
            )
        )


def seed_farmers(db):
    rng = np.random.default_rng(7)
    names = [f"Farmer {i + 1}" for i in range(500)]

    zone_weights = [0.18, 0.2, 0.24, 0.2, 0.18]
    zones = rng.choice([z.name for z in ZONE_CONFIGS], size=500, p=zone_weights)

    education_levels = rng.choice(["Primary", "Secondary", "Tertiary"], size=500, p=[0.42, 0.4, 0.18])

    ages = np.clip(rng.normal(47.55, 13.13, size=500), 25, 69)
    ages = np.round(ages).astype(int)

    trust = np.clip(rng.normal(2.55, 1.13, size=500), 1, 4)
    awareness = np.clip(rng.normal(3.4, 0.95, size=500), 1, 5)

    adopted_flags = np.array([False] * 500)
    adopted_indices = rng.choice(np.arange(500), size=179, replace=False)
    adopted_flags[adopted_indices] = True

    for i in range(500):
        farmer = Farmer(
            name=names[i],
            zone=str(zones[i]),
            farm_size_ha=round(float(np.clip(rng.normal(1.8, 0.7), 0.4, 5.0)), 2),
            education_level=str(education_levels[i]),
            adopted_insurance=bool(adopted_flags[i]),
            trust_score=round(float(trust[i]), 2),
            climate_awareness=round(float(awareness[i]), 2),
            age=int(ages[i]),
        )
        db.add(farmer)


def seed_users(db):
    demo_email = "researcher@hit.ac.zw"
    existing = db.query(User).filter(User.email == demo_email).first()
    if existing:
        return

    try:
        hashed_password = get_password_hash("password123")
    except Exception:
        hashed_password = "password123"

    db.add(
        User(
            email=demo_email,
            hashed_password=hashed_password,
            role="researcher",
            name="Chiwandanbebvu R. N.",
        )
    )


def seed_policies(db):
    rng = random.Random(10)
    farmers = db.query(Farmer).all()
    crop_cycle = ["Maize", "Sorghum", "Millet"]

    zone_lookup = {z.name: z for z in ZONE_CONFIGS}

    for i, farmer in enumerate(farmers):
        if not farmer.adopted_insurance:
            continue

        z = zone_lookup[farmer.zone]
        premium = max(1200.0, rng.gauss(z.premium, 950))
        claimed = rng.random() < z.claim_freq
        payout = max(0.0, rng.gauss(z.payout, z.payout * 0.15)) if claimed else 0.0
        status = "claimed" if claimed else ("active" if rng.random() > 0.25 else "expired")

        policy = InsurancePolicy(
            farmer_id=farmer.id,
            zone=farmer.zone,
            crop=crop_cycle[i % len(crop_cycle)],
            premium_zwl=round(premium, 2),
            payout_zwl=round(payout, 2),
            trigger_spei=round(rng.uniform(-1.3, -0.8), 2),
            loss_ratio=round((payout / premium) if premium > 0 else 0.0, 3),
            season=str(rng.choice(["2022", "2023", "2024"])),
            status=status,
        )
        db.add(policy)


def reset_db(db):
    db.query(InsurancePolicy).delete()
    db.query(User).delete()
    db.query(Farmer).delete()
    db.query(ClimateRecord).delete()


def run_seed() -> dict[str, int]:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        reset_db(db)
        seed_climate_records(db)
        db.commit()

        seed_farmers(db)
        db.commit()

        seed_users(db)
        db.commit()

        seed_policies(db)
        db.commit()

        climate_count = db.query(ClimateRecord).count()
        farmers_count = db.query(Farmer).count()
        policies_count = db.query(InsurancePolicy).count()
        users_count = db.query(User).count()

        print("Seeding complete.")
        print("climate_records:", climate_count)
        print("farmers:", farmers_count)
        print("insurance_policies:", policies_count)
        print("users:", users_count)
        return {
            "climate_records": climate_count,
            "farmers": farmers_count,
            "insurance_policies": policies_count,
            "users": users_count,
        }
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
