from sqlalchemy import (
    create_engine, Column, String, Float, Integer,
    Boolean, DateTime, Text, UniqueConstraint,
)
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime
import uuid
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./crop_insurance.db")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    full_name = Column(String)
    role = Column(String, default="researcher")
    institution = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)


class ClimateData(Base):
    __tablename__ = "climate_data"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    year = Column(Integer, index=True)
    zone = Column(String, index=True)
    crop = Column(String, index=True)
    rainfall_mm = Column(Float)
    temperature_c = Column(Float)
    drought_spei = Column(Float)
    yield_tonnes_ha = Column(Float)
    premium_zwl = Column(Float)
    payout_zwl = Column(Float)
    basis_risk = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)


class ZonePerformance(Base):
    __tablename__ = "zone_performance"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    zone = Column(String, unique=True, index=True)
    avg_premium_zwl = Column(Float)
    avg_payout_zwl = Column(Float)
    claim_frequency = Column(Float)
    avg_basis_risk = Column(Float)
    total_premiums = Column(Float)
    total_payouts = Column(Float)
    loss_ratio = Column(Float)
    sustainability_status = Column(String)
    weather_station_density = Column(Float)
    data_quality_score = Column(Float)
    avg_rainfall = Column(Float)
    avg_yield = Column(Float)
    updated_at = Column(DateTime, default=datetime.utcnow)


class GLMResult(Base):
    __tablename__ = "glm_results"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    model_type = Column(String)
    predictor = Column(String)
    coefficient = Column(Float)
    std_error = Column(Float)
    z_value = Column(Float)
    p_value = Column(Float)
    irr = Column(Float)
    significance = Column(String)
    run_date = Column(DateTime, default=datetime.utcnow)


class DiagnosticTest(Base):
    __tablename__ = "diagnostic_tests"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    test_name = Column(String)
    statistic = Column(Float)
    p_value = Column(Float)
    result = Column(String)
    interpretation = Column(Text)
    run_date = Column(DateTime, default=datetime.utcnow)


class ARIMAXResult(Base):
    __tablename__ = "arimax_results"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    zone = Column(String)
    crop = Column(String)
    year = Column(Integer)
    actual_yield = Column(Float)
    fitted_yield = Column(Float)
    forecast_yield = Column(Float)
    rmse = Column(Float)
    ljung_box_p = Column(Float)
    jarque_bera_p = Column(Float)
    run_date = Column(DateTime, default=datetime.utcnow)


class FarmerSurvey(Base):
    __tablename__ = "farmer_survey"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    respondent_id = Column(String)
    age = Column(Integer)
    zone = Column(String, index=True)
    education_level = Column(String)
    insurance_adopted = Column(Boolean)
    trust_score = Column(Float)
    climate_awareness = Column(Float)
    years_farming = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow)


class SimulationLog(Base):
    __tablename__ = "simulation_logs"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String)
    zone = Column(String)
    crop = Column(String)
    rainfall_mm = Column(Float)
    temperature_c = Column(Float)
    drought_spei = Column(Float)
    premium_zwl = Column(Float)
    payout_trigger = Column(Float)
    max_payout = Column(Float)
    subsidy_pct = Column(Float)
    predicted_yield = Column(Float)
    loss_ratio = Column(Float)
    trigger_met = Column(Boolean)
    estimated_payout = Column(Float)
    recommendation = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


def init_db():
    Base.metadata.create_all(bind=engine)
