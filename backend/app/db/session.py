import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/agririsk_db")
SQLITE_URL = os.getenv("SQLITE_URL", "sqlite:///./agririsk.db")
FORCE_SQLITE = os.getenv("FORCE_SQLITE", "false").strip().lower() in {"1", "true", "yes"}


def _sqlite_engine():
    return create_engine(SQLITE_URL, connect_args={"check_same_thread": False})


def _build_engine():
    if FORCE_SQLITE:
        return _sqlite_engine()

    try:
        postgres_engine = create_engine(DATABASE_URL, pool_pre_ping=True)
        with postgres_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return postgres_engine
    except Exception:
        return _sqlite_engine()


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
