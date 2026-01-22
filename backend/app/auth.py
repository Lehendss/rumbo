"""Autenticación con sesiones del lado del servidor.

El navegador solo recibe un token opaco en una cookie httpOnly; la sesión vive en
la tabla `sessions`.
"""

import secrets
from datetime import timedelta
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.clock import utcnow
from app.config import settings
from app.db import get_db
from app.models import User, UserSession

SESSION_COOKIE = "rumbo_session"

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_session(db: Session, user: User) -> UserSession:
    now = utcnow()
    session = UserSession(
        token=secrets.token_urlsafe(32),
        user=user,
        created_at=now,
        last_seen_at=now,
        expires_at=now + timedelta(hours=settings.session_hours),
    )
    db.add(session)
    db.commit()
    return session


def current_user(
    db: Annotated[Session, Depends(get_db)],
    token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> User:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesión no válida o expirada")
    if not token:
        raise unauthorized
    session = db.get(UserSession, token)
    now = utcnow()
    if session is None or session.expires_at <= now or not session.user.active:
        raise unauthorized
    # Expiración por inactividad: cada consulta extiende la sesión.
    session.last_seen_at = now
    session.expires_at = now + timedelta(hours=settings.session_hours)
    db.commit()
    return session.user


CurrentUser = Annotated[User, Depends(current_user)]
