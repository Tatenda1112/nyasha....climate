from typing import List


def calculate_loss_ratio(total_payouts: float, total_premiums: float) -> float:
    if total_premiums == 0:
        return 0.0
    return round(total_payouts / total_premiums, 4)


def get_sustainability_status(loss_ratio: float) -> str:
    if loss_ratio < 0.7:
        return "Sustainable"
    if loss_ratio < 1.0:
        return "Marginal"
    if loss_ratio < 1.5:
        return "Unsustainable"
    return "Critical"


def _crop_specific_recommendations(crop: str) -> List[str]:
    key = (crop or "").strip().lower()
    if key == "tobacco":
        return [
            "Add quality-loss and curing-risk riders to protect tobacco grade value.",
            "Use stricter trigger validation because tobacco payout sensitivity is high.",
        ]
    if key == "maize":
        return [
            "Prioritize drought-trigger calibration because maize yield is highly SPEI-sensitive.",
        ]
    if key == "sorghum":
        return [
            "Maintain moderate trigger thresholds; sorghum is more drought-resilient than maize.",
        ]
    if key == "millet":
        return [
            "Use lower-premium products with moderate payout ceilings for millet portfolios.",
        ]
    return [
        "Review crop-specific trigger calibration and payout caps for this crop.",
    ]


def get_sustainability_recommendations(loss_ratio: float, crop: str = "Maize") -> List[str]:
    if loss_ratio < 0.7:
        base = [
            "Insurance design is financially sustainable.",
            "Consider expanding coverage to more enrolled farmers.",
            "Current premium and payout structure is well-calibrated.",
        ]
    elif loss_ratio < 1.0:
        base = [
            "Monitor loss ratio closely - approaching break-even point.",
            "Consider minor premium adjustment in high-drought years.",
            "Review payout triggers for index precision.",
        ]
    elif loss_ratio < 1.5:
        base = [
            "Loss ratio exceeds 1.0 - insurance is unsustainable at current pricing.",
            "Raise premiums by 20-30% or reduce maximum payout ceiling.",
            "Consider government subsidy support to bridge the funding gap.",
            "Align payout triggers more precisely with actual crop losses (basis risk reduction).",
        ]
    else:
        base = [
            "CRITICAL: Loss ratio severely unsustainable - major redesign required.",
            "Premium must be significantly increased or zone re-classified.",
            "Consider whether index insurance is appropriate for this agro-ecological zone.",
            "Weather station density too low for reliable index - basis risk > 0.5.",
            "Recommend full pilot re-evaluation before any commercial rollout.",
            "Reference: Chiwandambebvu (2025) - Zones III-V require structural policy reform.",
        ]

    return base + _crop_specific_recommendations(crop)


def calculate_trigger_payout(
    drought_spei: float,
    payout_trigger_spei: float,
    max_payout_zwl: float,
) -> tuple[bool, float]:
    trigger_met = drought_spei <= payout_trigger_spei
    if trigger_met:
        payout = min(max_payout_zwl, max_payout_zwl * abs(drought_spei) / 2.0)
    else:
        payout = 0.0
    return trigger_met, round(payout, 2)
