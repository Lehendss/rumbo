"""Datos de prueba de Rumbo.

Vacía la base y la vuelve a llenar. Las fechas se calculan a partir de hoy, así
el tablero siempre tiene algo que mostrar.

    uv run python -m app.seed
"""

from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.auth import hash_password
from app.db import Base, SessionLocal
from app.models import User

DEMO_PASSWORD = "rumbo2026"


def reset(db: Session) -> None:
    for table in reversed(Base.metadata.sorted_tables):
        db.execute(table.delete())


def seed_users(db: Session) -> list[User]:
    password_hash = hash_password(DEMO_PASSWORD)
    users = [
        User(name="Gabriela Peña", email="admin@rumbo.ec", password_hash=password_hash),
        User(name="Jorge Calle", email="flota@rumbo.ec", password_hash=password_hash),
        User(name="Luis Quezada", email="taller@rumbo.ec", password_hash=password_hash),
    ]
    db.add_all(users)
    return users


def main() -> None:
    with SessionLocal() as db:
        reset(db)
        seed_users(db)
        db.commit()
    print(f"Datos de prueba cargados. Contraseña de los usuarios demo: {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
