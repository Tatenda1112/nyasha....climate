from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.db.session import Base


class ClimateRecord(Base):
    __tablename__ = "climate_records"

    id = Column(Integer, primary_key=True, index=True)
    year = Column(Integer, index=True)
    zone = Column(String(20), index=True)
    crop = Column(String(20), index=True)
    rainfall_mm = Column(Float)
    temperature_c = Column(Float)
    drought_spei = Column(Float)
    yield_tonnes_ha = Column(Float)
    premium_zwl = Column(Float)
    payout_zwl = Column(Float)
    basis_risk = Column(Float)


class Farmer(Base):
    __tablename__ = "farmers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120))
    zone = Column(String(20), index=True)
    farm_size_ha = Column(Float)
    education_level = Column(String(20), index=True)
    adopted_insurance = Column(Boolean, default=False)
    trust_score = Column(Float)
    climate_awareness = Column(Float)
    age = Column(Integer)

    policies = relationship("InsurancePolicy", back_populates="farmer", cascade="all,delete")


class InsurancePolicy(Base):
    __tablename__ = "insurance_policies"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("farmers.id"), nullable=False, index=True)
    zone = Column(String(20), index=True)
    crop = Column(String(20))
    premium_zwl = Column(Float)
    payout_zwl = Column(Float)
    trigger_spei = Column(Float)
    loss_ratio = Column(Float)
    season = Column(String(20), index=True)
    status = Column(String(20), index=True)

    farmer = relationship("Farmer", back_populates="policies")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, index=True)
    hashed_password = Column(String(255))
    role = Column(String(20), index=True)
    name = Column(String(120))
