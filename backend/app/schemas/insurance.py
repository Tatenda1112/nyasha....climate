from pydantic import BaseModel


class InsuranceMetric(BaseModel):
    zone: str
    avg_premium: float
    avg_payout: float
    claim_frequency: float
    basis_risk: float
    total_premiums: float
    total_payouts: float
    loss_ratio: float
    status: str


class InsuranceSimulationRequest(BaseModel):
    zone: str
    crop: str
    rainfall_mm: float
    temperature_c: float
    drought_spei: float
    premium_zwl: float
    trigger_spei: float
    max_payout_zwl: float
    subsidy_pct: float


class InsuranceSimulationResponse(BaseModel):
    predicted_yield: float
    trigger_met: bool
    estimated_payout: float
    loss_ratio: float
    basis_risk: float
    loss_ratio_status: str
    recommendations: list[str]


class PremiumRequest(BaseModel):
    zone: str
    crop: str
    farm_size_ha: float


class PremiumResponse(BaseModel):
    recommended_premium: float
    coverage_amount: float
    trigger_spei: float
    basis_risk: float
