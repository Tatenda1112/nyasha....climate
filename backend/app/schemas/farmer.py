from pydantic import BaseModel


class FarmerResponse(BaseModel):
    id: int
    name: str
    zone: str
    age: int
    education_level: str
    adopted_insurance: bool
    trust_score: float
    climate_awareness: float
    farm_size_ha: float


class FarmerCreateRequest(BaseModel):
    name: str
    zone: str
    farm_size_ha: float
    education_level: str
    adopted_insurance: bool
    trust_score: float
    climate_awareness: float
    age: int


class FarmerPolicyResponse(BaseModel):
    id: int
    farmer_id: int
    zone: str
    crop: str
    premium_zwl: float
    payout_zwl: float
    trigger_spei: float
    loss_ratio: float
    season: str
    status: str


class ClaimRequest(BaseModel):
    season: str
    reported_yield: float
    notes: str
