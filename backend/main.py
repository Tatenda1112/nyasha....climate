import logging
import os
import time

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from services.database import SessionLocal, User, init_db
from services.dataframes import normalize_climate_df, normalize_policies_df, normalize_survey_df
from routers import arimax, auth, climate, dashboard, data, farmers, glm, insurance, models, reports, simulator, survey, zones
from routers.auth import hash_password

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s - %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_EMAIL = "nyashareason@gmail.com"
DEFAULT_PASSWORD = "Nyashareason1112@"
BASE_DIR = os.path.dirname(__file__)
DATA_DIR = os.path.join(BASE_DIR, "data")
CLIMATE_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_climate.csv")
SURVEY_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_farmers.csv")
POLICIES_SNAPSHOT = os.path.join(DATA_DIR, "uploaded_policies.csv")


def _load_snapshot(path: str, normalizer) -> pd.DataFrame:
    if not os.path.exists(path):
        return pd.DataFrame()
    try:
        return normalizer(pd.read_csv(path))
    except Exception as exc:
        logger.warning(f"Failed loading snapshot {path}: {exc}")
        return pd.DataFrame()


def ensure_default_user() -> None:
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.email == DEFAULT_EMAIL).first()
        if not existing:
            import uuid

            user = User(
                id=str(uuid.uuid4()),
                email=DEFAULT_EMAIL,
                password_hash=hash_password(DEFAULT_PASSWORD),
                full_name="Nyasha Reason",
                role="admin",
                institution="HIT Zimbabwe",
            )
            db.add(user)
            db.commit()
            logger.info(f"Default user created - email: {DEFAULT_EMAIL}")
        else:
            existing.password_hash = hash_password(DEFAULT_PASSWORD)
            db.commit()
            logger.info(f"Default user already exists and password reset - email: {DEFAULT_EMAIL}")
    finally:
        db.close()


app = FastAPI(
    title="Crop Insurance Research Platform",
    description="Climate Risk & Index-Based Crop Insurance - Zimbabwe 2000-2024",
    version="1.0.0",
)


@app.on_event("startup")
async def startup_event():
    logger.info("Initialising database...")
    init_db()
    ensure_default_user()

    try:
        # Restore latest uploaded snapshots when present.
        app.state.climate_df = _load_snapshot(CLIMATE_SNAPSHOT, normalize_climate_df)
        app.state.survey_df = _load_snapshot(SURVEY_SNAPSHOT, normalize_survey_df)
        app.state.policies_df = _load_snapshot(POLICIES_SNAPSHOT, normalize_policies_df)
        app.state.manual_farmers = []

        climate_rows = len(app.state.climate_df)
        survey_rows = len(app.state.survey_df)
        policies_rows = len(app.state.policies_df)
        logger.info(f"Climate data loaded: {climate_rows} rows")
        logger.info(f"Survey data loaded: {survey_rows} rows")
        logger.info(f"Policies data loaded: {policies_rows} rows")
        logger.info("Startup complete")
    except FileNotFoundError as exc:
        logger.error(f"CSV file not found: {exc}")
        app.state.climate_df = pd.DataFrame()
        app.state.survey_df = pd.DataFrame()
        app.state.policies_df = pd.DataFrame()
        app.state.manual_farmers = []
    except Exception as exc:
        logger.error(f"Startup error: {exc}", exc_info=True)
        app.state.climate_df = pd.DataFrame()
        app.state.survey_df = pd.DataFrame()
        app.state.policies_df = pd.DataFrame()
        app.state.manual_farmers = []

ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    os.getenv("FRONTEND_URL", "https://your-app.vercel.app"),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = time.perf_counter() - start
    logger.info(f"{request.method} {request.url.path} -> {response.status_code} ({duration:.3f}s)")
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# Base routes.
app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
app.include_router(zones.router, prefix="/zones", tags=["zones"])
app.include_router(glm.router, prefix="/glm", tags=["glm"])
app.include_router(arimax.router, prefix="/arimax", tags=["arimax"])
app.include_router(simulator.router, prefix="/simulator", tags=["simulator"])
app.include_router(survey.router, prefix="/survey", tags=["survey"])
app.include_router(climate.router, prefix="/climate", tags=["climate"])
app.include_router(insurance.router, prefix="/insurance", tags=["insurance"])
app.include_router(models.router, prefix="/models", tags=["models"])
app.include_router(farmers.router, prefix="/farmers", tags=["farmers"])
app.include_router(data.router, prefix="/data", tags=["data"])
app.include_router(reports.router, prefix="/reports", tags=["reports"])

# Versioned routes used by frontend calls.
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["dashboard"])
app.include_router(zones.router, prefix="/api/v1/zones", tags=["zones"])
app.include_router(glm.router, prefix="/api/v1/glm", tags=["glm"])
app.include_router(arimax.router, prefix="/api/v1/arimax", tags=["arimax"])
app.include_router(simulator.router, prefix="/api/v1/simulator", tags=["simulator"])
app.include_router(survey.router, prefix="/api/v1/survey", tags=["survey"])
app.include_router(climate.router, prefix="/api/v1/climate", tags=["climate"])
app.include_router(insurance.router, prefix="/api/v1/insurance", tags=["insurance"])
app.include_router(models.router, prefix="/api/v1/models", tags=["models"])
app.include_router(farmers.router, prefix="/api/v1/farmers", tags=["farmers"])
app.include_router(data.router, prefix="/api/v1/data", tags=["data"])
app.include_router(reports.router, prefix="/api/v1/reports", tags=["reports"])


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok", "version": "1.0"}
