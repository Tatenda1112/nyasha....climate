from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db.models import User
from app.db.session import get_db

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-this")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
router = APIRouter()

HARDCODED_EMAIL = "nyashareason@gmail.com"
HARDCODED_PASSWORD = "Nyashareason1112@"
HARDCODED_NAME = "Nyasha Reason"
HARDCODED_ROLE = "researcher"
HARDCODED_ID = 1


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(db: Session = Depends(get_db), token: str = Depends(oauth2_scheme)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str | None = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError as exc:
        raise credentials_exception from exc

    if email.strip().lower() == HARDCODED_EMAIL:
        pseudo_user = User(
            id=HARDCODED_ID,
            email=HARDCODED_EMAIL,
            hashed_password="",
            role=HARDCODED_ROLE,
            name=HARDCODED_NAME,
        )
        return pseudo_user

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_exception
    return user


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session | None = Depends(get_db)) -> LoginResponse:
    email = payload.email.strip().lower()
    password = payload.password.strip()

    if email == HARDCODED_EMAIL and password == HARDCODED_PASSWORD:
        access_token = create_access_token(data={"sub": HARDCODED_EMAIL, "role": HARDCODED_ROLE})
        return LoginResponse(
            access_token=access_token,
            token_type="bearer",
            user=UserOut(
                id=HARDCODED_ID,
                name=HARDCODED_NAME,
                email=HARDCODED_EMAIL,
                role=HARDCODED_ROLE,
            ),
        )

    user = None
    if db is not None:
        try:
            user = db.query(User).filter(func.lower(User.email) == email).first()
        except SQLAlchemyError:
            user = None
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    access_token = create_access_token(data={"sub": user.email, "role": user.role})
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut(id=user.id, name=user.name, email=user.email, role=user.role),
    )


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut(id=current_user.id, name=current_user.name, email=current_user.email, role=current_user.role)
