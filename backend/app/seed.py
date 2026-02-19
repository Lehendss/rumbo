"""Datos de prueba de Rumbo.

Vacía la base y la vuelve a llenar. Las fechas se calculan a partir de hoy, así
el tablero siempre tiene algo que mostrar.

    uv run python -m app.seed
"""

import random
from datetime import date, timedelta

from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.auth import hash_password
from app.clock import local_today
from app.db import Base, SessionLocal
from app.maintenance import DEFAULT_PLANS, add_months
from app.models import MaintenancePlan, User, Vehicle

DEMO_PASSWORD = "rumbo2026"

# (tipo, marca, modelo, cantidad)
FLEET = [
    ("heavy_truck", "Hino", "Serie 500 GH", 4),
    ("heavy_truck", "Chevrolet", "FVR", 2),
    ("heavy_truck", "Hyundai", "HD120", 2),
    ("light_truck", "Chevrolet", "NPR", 6),
    ("light_truck", "Chevrolet", "NHR", 4),
    ("light_truck", "Chevrolet", "NQR", 2),
    ("light_truck", "Hino", "Dutro 300", 3),
    ("light_truck", "Hyundai", "HD78", 2),
    ("light_truck", "JAC", "N80", 1),
    ("van", "Mercedes-Benz", "Sprinter 515", 4),
    ("van", "Chevrolet", "N300 Max Cargo", 2),
    ("van", "Hyundai", "H1", 2),
    ("pickup", "Chevrolet", "D-Max", 3),
    ("pickup", "Toyota", "Hilux", 2),
    ("pickup", "Mazda", "BT-50", 1),
]

# Kilómetros por año según el tipo: los camiones de ruta recorren más.
KM_PER_YEAR = {
    "heavy_truck": (45_000, 65_000),
    "light_truck": (30_000, 45_000),
    "van": (25_000, 40_000),
    "pickup": (18_000, 30_000),
}

# Primera letra de la placa: A Azuay, U Cañar (Cuenca); G Guayas, O El Oro (Guayaquil).
PLATE_PROVINCES = {"Cuenca": "AAAU", "Guayaquil": "GGGO"}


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


def make_plate(rng: random.Random, base: str, taken: set[str]) -> str:
    letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    while True:
        plate = (
            rng.choice(PLATE_PROVINCES[base])
            + rng.choice(letters)
            + rng.choice(letters)
            + f"-{rng.randint(1000, 9999)}"
        )
        if plate not in taken:
            taken.add(plate)
            return plate


def seed_vehicles(db: Session, rng: random.Random, today: date) -> list[Vehicle]:
    vehicles = []
    taken: set[str] = set()
    for vehicle_type, make, model, count in FLEET:
        for _ in range(count):
            base = "Cuenca" if rng.random() < 0.6 else "Guayaquil"
            year = rng.randint(2012, 2025)
            years_in_use = max(today.year - year, 0) + rng.random()
            low, high = KM_PER_YEAR[vehicle_type]
            vehicles.append(
                Vehicle(
                    plate=make_plate(rng, base, taken),
                    make=make,
                    model=model,
                    year=year,
                    type=vehicle_type,
                    base=base,
                    odometer_km=int(round(years_in_use * rng.randint(low, high), -1)),
                    status="active",
                )
            )

    # Las unidades más viejas: dos dadas de baja y una fuera de servicio.
    oldest = sorted(vehicles, key=lambda v: (v.year, -v.odometer_km))
    for vehicle in oldest[:2]:
        vehicle.status = "retired"
    oldest[2].status = "out_of_service"

    db.add_all(vehicles)
    return vehicles


def seed_maintenance_plans(
    db: Session, rng: random.Random, today: date, vehicles: list[Vehicle]
) -> list[MaintenancePlan]:
    """Planes por defecto para cada vehículo, con la última vez repartida en el pasado.

    Alrededor del 10 % queda vencido: el último servicio se hizo hace un poco más
    que el intervalo. Un par de planes vencen justo hoy.
    """
    plans = []
    for vehicle in vehicles:
        if vehicle.status == "retired":
            continue
        for kind, interval_km, interval_months in DEFAULT_PLANS[vehicle.type]:
            elapsed = rng.uniform(0.05, 1.12)
            if interval_months:
                last_done_on = today - timedelta(days=int(interval_months * 30.4 * elapsed))
            else:
                last_done_on = today - timedelta(days=rng.randint(30, 400))
            km_elapsed = interval_km * (elapsed if interval_months else rng.uniform(0.05, 1.05))
            plans.append(
                MaintenancePlan(
                    vehicle_id=vehicle.id,
                    kind=kind,
                    interval_km=interval_km,
                    interval_months=interval_months,
                    last_done_on=last_done_on,
                    last_done_km=vehicle.odometer_km - int(round(km_elapsed, -1)),
                )
            )

    by_date = next(p for p in plans if p.interval_months)
    by_date.last_done_on = add_months(today, -by_date.interval_months)
    by_km = next(p for p in plans if not p.interval_months)
    by_km.last_done_km = next(v for v in vehicles if v.id == by_km.vehicle_id).odometer_km - (
        by_km.interval_km
    )

    db.add_all(plans)
    return plans


def main() -> None:
    rng = random.Random(2026)
    today = local_today()
    with SessionLocal() as db:
        reset(db)
        seed_users(db)
        vehicles = seed_vehicles(db, rng, today)
        db.flush()
        seed_maintenance_plans(db, rng, today, vehicles)
        db.commit()
    print(f"Datos de prueba cargados. Contraseña de los usuarios demo: {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
