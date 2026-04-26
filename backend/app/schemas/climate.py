from pydantic import BaseModel


class ClimateDataPoint(BaseModel):
    year: int
    rainfall_mm: float
    temperature_c: float
    drought_spei: float
    yield_tonnes_ha: float


class ClimateZone(BaseModel):
    name: str
    rainfall_range: str
    description: str
    risk_level: str


class CorrelationResponse(BaseModel):
    matrix: list[list[float]]
    variables: list[str]
