from fastapi import APIRouter, Request
from typing import Any, Dict, List

from routers.zones import ZONE_STATIC

router = APIRouter()


def _has_columns(df, required: list[str]) -> bool:
    return df is not None and all(col in df.columns for col in required)


def _loss_ratio_status(loss_ratio: float) -> str:
    if loss_ratio < 0.8:
        return "Sustainable"
    if loss_ratio <= 1.3:
        return "Marginal"
    if loss_ratio <= 2.0:
        return "Unsustainable"
    return "Critical"


@router.get("/metrics")
def insurance_metrics(request: Request) -> List[Dict[str, Any]]:
    climate_df = request.app.state.climate_df
    rows: List[Dict[str, Any]] = []
    has_climate = _has_columns(climate_df, ["zone", "premium_zwl", "payout_zwl", "basis_risk"])

    for zone, static in ZONE_STATIC.items():
        if has_climate:
            zdf = climate_df[climate_df["zone"] == zone]
            if len(zdf) > 0:
                avg_premium = round(float(zdf["premium_zwl"].mean()), 2)
                avg_payout = round(float(zdf["payout_zwl"].mean()), 2)
                claim_frequency = round(float((zdf["payout_zwl"] > 0).mean()), 2)
                basis_risk = round(float(zdf["basis_risk"].mean()), 2)
                total_premiums = round(float(zdf["premium_zwl"].sum()), 2)
                total_payouts = round(float(zdf["payout_zwl"].sum()), 2)
                loss_ratio = 0.0 if total_premiums <= 0 else round(total_payouts / total_premiums, 2)
                rows.append(
                    {
                        "zone": zone,
                        "avg_premium": avg_premium,
                        "avg_payout": avg_payout,
                        "claim_frequency": claim_frequency,
                        "basis_risk": basis_risk,
                        "total_premiums": total_premiums,
                        "total_payouts": total_payouts,
                        "loss_ratio": loss_ratio,
                        "status": _loss_ratio_status(loss_ratio),
                    }
                )
                continue

        rows.append(
            {
                "zone": zone,
                "avg_premium": 0.0,
                "avg_payout": 0.0,
                "claim_frequency": 0.0,
                "basis_risk": 0.0,
                "total_premiums": 0.0,
                "total_payouts": 0.0,
                "loss_ratio": 0.0,
                "status": "No Data",
            }
        )

    return rows
