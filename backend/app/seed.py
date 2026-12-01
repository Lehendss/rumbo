"""Datos de prueba de Rumbo.

Vacía la base y la vuelve a llenar. Las fechas se calculan a partir de hoy, así
el tablero siempre tiene algo que mostrar.

    uv run python -m app.seed
"""

import random
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.auth import hash_password
from app.clock import LOCAL_TZ, local_today, utcnow
from app.db import Base, SessionLocal
from app.maintenance import DEFAULT_PLANS, add_months
from app.maintenance import KINDS as KIND_LABELS
from app.models import (
    Assignment,
    Driver,
    MaintenancePlan,
    MaintenanceRecord,
    OdometerReading,
    Trip,
    User,
    Vehicle,
    WorkOrder,
)
from app.services import roads
from app.services.cargo import pick_cargo
from app.services.cedula import check_digit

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

# Talleres externos (nombres inventados) y el taller propio.
SHOPS = {
    "oil": ["Taller interno", "Lubricadora La Merced", "Lubricadora Ricaurte"],
    "brakes": ["Taller interno", "Frenos y Embragues del Sur"],
    "clutch": ["Frenos y Embragues del Sur", "Taller interno"],
    "tires": ["Llantas Totoracocha", "Tecnillanta Guayaquil"],
    "alignment": ["Llantas Totoracocha", "Tecnillanta Guayaquil", "Alineación Rápida Austro"],
    "general": ["Taller interno", "Concesionario de la marca"],
}

# Costo en USD por tipo de mantenimiento (mínimo, máximo) para un camión liviano.
COSTS = {
    "oil": (70, 140),
    "brakes": (150, 420),
    "clutch": (380, 950),
    "tires": (900, 2600),
    "alignment": (35, 70),
    "general": (160, 450),
}
COST_FACTOR = {"heavy_truck": 1.8, "light_truck": 1.0, "van": 0.8, "pickup": 0.6}

FIRST_NAMES = [
    "Marco Vinicio", "Diego", "Fernando", "Wilson", "Patricio", "Édison", "Christian", "Fabián",
    "Holger", "Freddy", "Darwin", "Kléber", "Segundo", "Ángel", "Rubén", "Javier", "Milton",
    "Washington", "Geovanny", "Andrés", "Juan Carlos", "Luis Alberto", "Jorge Enrique",
    "María Fernanda", "Verónica", "Manuel", "Oswaldo", "Hernán", "Iván", "Rolando",
]
SURNAMES = {
    "Cuenca": [
        "Zhunio", "Pesántez", "Coronel", "Tenesaca", "Quizhpi", "Sarmiento", "Merchán", "Bermeo",
        "Cabrera", "Durán", "Morocho", "Naula", "Saquicela", "Tapia", "Uyaguari", "Vázquez",
        "Zhindón", "Avilés", "Brito", "Jara",
    ],
    "Guayaquil": [
        "Alvarado", "Bajaña", "Cedeño", "Chávez", "Franco", "Macías", "Mendoza", "Mero",
        "Moreira", "Murillo", "Plúas", "Salazar", "Solórzano", "Vera", "Zambrano", "Villacís",
    ],
}
# Prefijo provincial de la cédula: casi todos de la provincia de la sede, algunos de al lado.
CEDULA_PROVINCES = {
    "Cuenca": ["01"] * 5 + ["03", "14"],
    "Guayaquil": ["09"] * 5 + ["07", "12", "13"],
}

# Primera letra de la placa: A Azuay, U Cañar (Cuenca); G Guayas, O El Oro (Guayaquil).
PLATE_PROVINCES = {"Cuenca": "AAAU", "Guayaquil": "GGGO"}


def reset(db: Session) -> None:
    for table in reversed(Base.metadata.sorted_tables):
        db.execute(table.delete())


def seed_users(db: Session) -> list[User]:
    password_hash = hash_password(DEMO_PASSWORD)
    users = [
        User(
            name="Gabriela Peña", email="admin@rumbo.ec", role="admin", password_hash=password_hash
        ),
        User(
            name="Jorge Calle",
            email="flota@rumbo.ec",
            role="fleet_manager",
            password_hash=password_hash,
        ),
        User(
            name="Luis Quezada",
            email="taller@rumbo.ec",
            role="mechanic",
            password_hash=password_hash,
        ),
        User(
            name="Byron Guamán",
            email="byron.guaman@rumbo.ec",
            role="mechanic",
            password_hash=password_hash,
        ),
        User(
            name="Santiago Ochoa",
            email="santiago.ochoa@rumbo.ec",
            role="mechanic",
            password_hash=password_hash,
        ),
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


def km_per_day(vehicle: Vehicle, today: date) -> float:
    days_in_use = max((today - date(vehicle.year, 1, 1)).days, 180)
    return vehicle.odometer_km / days_in_use


def km_on(vehicle: Vehicle, day: date, today: date) -> int:
    """Kilometraje aproximado que tenía el vehículo en una fecha pasada."""
    km = vehicle.odometer_km - (today - day).days * km_per_day(vehicle, today)
    return max(int(round(km, -1)), 0)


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
        rate = km_per_day(vehicle, today)
        for kind, interval_km, interval_months in DEFAULT_PLANS[vehicle.type]:
            # Días hasta el vencimiento: manda lo que ocurra primero, fecha o km.
            days_to_due = interval_km / rate
            if interval_months:
                days_to_due = min(days_to_due, interval_months * 30.4)
            days_ago = int(days_to_due * rng.uniform(0.05, 1.12))
            last_done_on = today - timedelta(days=days_ago)
            plans.append(
                MaintenancePlan(
                    vehicle_id=vehicle.id,
                    kind=kind,
                    interval_km=interval_km,
                    interval_months=interval_months,
                    last_done_on=last_done_on,
                    last_done_km=km_on(vehicle, last_done_on, today),
                )
            )

    vehicles_by_id = {v.id: v for v in vehicles}

    def rate_of(plan: MaintenancePlan) -> float:
        return km_per_day(vehicles_by_id[plan.vehicle_id], today)

    # Uno que vence hoy por fecha (donde la fecha llega antes que los km)...
    by_date = next(
        p
        for p in plans
        if p.interval_months and p.interval_months * 30.4 < p.interval_km / rate_of(p)
    )
    by_date.last_done_on = add_months(today, -by_date.interval_months)
    by_date.last_done_km = km_on(vehicles_by_id[by_date.vehicle_id], by_date.last_done_on, today)
    # ...y otro que vence justo en el kilometraje actual.
    by_km = next(p for p in plans if not p.interval_months)
    by_km.last_done_km = vehicles_by_id[by_km.vehicle_id].odometer_km - by_km.interval_km
    by_km.last_done_on = today - timedelta(days=int(by_km.interval_km / rate_of(by_km)))

    db.add_all(plans)
    return plans


def seed_maintenance_records(
    db: Session,
    rng: random.Random,
    today: date,
    plans: list[MaintenancePlan],
    vehicles: list[Vehicle],
) -> list[MaintenanceRecord]:
    """Historial: el último registro coincide con el plan y hay uno a tres anteriores."""
    vehicles_by_id = {v.id: v for v in vehicles}
    records = []
    for plan in plans:
        vehicle = vehicles_by_id[plan.vehicle_id]
        performed_on, odometer_km = plan.last_done_on, plan.last_done_km
        for _ in range(rng.randint(2, 4)):
            if performed_on < date(vehicle.year, 1, 1):
                break
            low, high = COSTS[plan.kind]
            cost = rng.uniform(low, high) * COST_FACTOR[vehicle.type]
            shop = rng.choice(SHOPS[plan.kind])
            if shop == "Tecnillanta Guayaquil" and vehicle.base == "Cuenca":
                shop = "Llantas Totoracocha"
            records.append(
                MaintenanceRecord(
                    plan_id=plan.id,
                    vehicle_id=vehicle.id,
                    kind=plan.kind,
                    performed_on=performed_on,
                    odometer_km=odometer_km,
                    shop=shop,
                    cost_usd=Decimal(f"{cost:.2f}"),
                    notes="",
                )
            )
            if plan.interval_months:
                performed_on = add_months(performed_on, -plan.interval_months)
            else:
                days = int(plan.interval_km / km_per_day(vehicle, today))
                performed_on -= timedelta(days=days)
            performed_on -= timedelta(days=rng.randint(0, 20))
            odometer_km = km_on(vehicle, performed_on, today)
    db.add_all(records)
    return records


def at_local(day: date, hour: int, minute: int = 0) -> datetime:
    """Fecha y hora de Ecuador convertida a UTC, como se guarda en la base."""
    return datetime.combine(day, time(hour, minute), tzinfo=LOCAL_TZ).astimezone(UTC)


# Rumbo se empezó a usar en enero de 2026: ahí se cargó la flota.
GO_LIVE = date(2026, 1, 26)


def seed_odometer_readings(
    db: Session, rng: random.Random, today: date, vehicles: list[Vehicle]
) -> None:
    """Lectura inicial al cargar la flota en Rumbo y una lectura manual cada mes."""
    readings = []
    for vehicle in vehicles:
        vehicle.created_at = at_local(GO_LIVE, 9, rng.randint(0, 59))
        readings.append(
            OdometerReading(
                vehicle_id=vehicle.id,
                reading_km=km_on(vehicle, GO_LIVE, today),
                recorded_at=vehicle.created_at,
                source="initial",
            )
        )
        if vehicle.status == "retired":
            continue
        day = GO_LIVE + timedelta(days=30)
        while day < today - timedelta(days=7):
            while day.weekday() >= 5:  # las lecturas se toman en días laborables
                day += timedelta(days=1)
            readings.append(
                OdometerReading(
                    vehicle_id=vehicle.id,
                    reading_km=km_on(vehicle, day, today),
                    recorded_at=at_local(day, rng.randint(7, 17), rng.randint(0, 59)),
                    source="manual",
                )
            )
            day += timedelta(days=rng.randint(26, 34))
        readings.append(
            OdometerReading(
                vehicle_id=vehicle.id,
                reading_km=vehicle.odometer_km,
                recorded_at=utcnow() - timedelta(minutes=rng.randint(20, 300)),
                source="manual",
            )
        )
    db.add_all(readings)


def make_cedula(rng: random.Random, base: str, taken: set[str]) -> str:
    while True:
        first_nine = (
            rng.choice(CEDULA_PROVINCES[base])
            + str(rng.randint(0, 5))
            + "".join(str(rng.randint(0, 9)) for _ in range(6))
        )
        cedula = first_nine + str(check_digit(first_nine))
        if cedula not in taken:
            taken.add(cedula)
            return cedula


def seed_drivers(db: Session, rng: random.Random, today: date) -> list[Driver]:
    """40 conductores: 13 con licencia tipo E (pesados) y el resto tipo C."""
    # (sede, licencia, cuántos)
    roster = [
        ("Cuenca", "E", 8),
        ("Guayaquil", "E", 5),
        ("Cuenca", "C", 14),
        ("Guayaquil", "C", 13),
    ]
    drivers = []
    taken: set[str] = set()
    for base, license_type, count in roster:
        for _ in range(count):
            surnames = rng.sample(SURNAMES[base], 2)
            drivers.append(
                Driver(
                    first_name=rng.choice(FIRST_NAMES),
                    last_name=" ".join(surnames),
                    cedula=make_cedula(rng, base, taken),
                    phone="09" + "".join(str(rng.randint(0, 9)) for _ in range(8)),
                    license_type=license_type,
                    license_expires_on=today + timedelta(days=rng.randint(60, 5 * 365)),
                    base=base,
                    active=True,
                    created_at=at_local(GO_LIVE + timedelta(days=rng.randint(180, 190)), 10),
                )
            )
    # Una licencia vencida, dos por vencer y dos conductores que ya no trabajan aquí.
    drivers[20].license_expires_on = today - timedelta(days=12)
    drivers[5].license_expires_on = today + timedelta(days=9)
    drivers[30].license_expires_on = today + timedelta(days=24)
    drivers[25].active = False  # Cuenca
    drivers[39].active = False  # Guayaquil
    db.add_all(drivers)
    return drivers


def seed_assignments(
    db: Session, rng: random.Random, today: date, vehicles: list[Vehicle], drivers: list[Driver]
) -> list[Assignment]:
    """Un conductor por vehículo desde que se cargó la flota, con algo de historia.

    - Cada sede deja un vehículo sin conductor: su conductor anterior ya no trabaja aquí.
    - Algunas parejas de conductores se intercambiaron los vehículos a mitad de año.
    """
    assignments = []
    leavers = [d for d in drivers if not d.active]
    for base in ("Cuenca", "Guayaquil"):
        pool_e = [d for d in drivers if d.active and d.base == base and d.license_type == "E"]
        pool_c = [d for d in drivers if d.active and d.base == base and d.license_type == "C"]
        fleet = [v for v in vehicles if v.base == base and v.status in ("active", "in_shop")]
        fleet.sort(key=lambda v: v.type != "heavy_truck")  # los pesados primero

        pairs: list[tuple[Vehicle, Driver]] = []
        for vehicle in fleet:
            pool = pool_e if vehicle.type == "heavy_truck" else (pool_c or pool_e)
            if pool:
                pairs.append((vehicle, pool.pop(rng.randrange(len(pool)))))

        # El último vehículo se queda sin conductor: el anterior renunció.
        orphan, _ = pairs.pop()
        leaver = next((d for d in leavers if d.base == base), None)
        if leaver is not None:
            leavers.remove(leaver)
            assignments.append(
                Assignment(
                    driver_id=leaver.id,
                    vehicle_id=orphan.id,
                    starts_on=GO_LIVE,
                    ends_on=today - timedelta(days=rng.randint(20, 45)),
                )
            )

        swapped: set[int] = set()
        for i in range(0, len(pairs) - 1, 4):
            (v1, d1), (v2, d2) = pairs[i], pairs[i + 1]
            needs_e = "heavy_truck" in (v1.type, v2.type)
            if needs_e and not (d1.license_type == d2.license_type == "E"):
                continue
            day = GO_LIVE + timedelta(days=rng.randint(60, 200))
            for vehicle, before, after in ((v1, d2, d1), (v2, d1, d2)):
                assignments.append(
                    Assignment(
                        driver_id=before.id,
                        vehicle_id=vehicle.id,
                        starts_on=GO_LIVE,
                        ends_on=day - timedelta(days=1),
                    )
                )
                assignments.append(
                    Assignment(driver_id=after.id, vehicle_id=vehicle.id, starts_on=day)
                )
            swapped.update((v1.id, v2.id))

        for vehicle, driver in pairs:
            if vehicle.id not in swapped:
                assignments.append(
                    Assignment(driver_id=driver.id, vehicle_id=vehicle.id, starts_on=GO_LIVE)
                )
    db.add_all(assignments)
    return assignments


REPAIRS = [
    "Revisar fuga de aceite en el cárter",
    "Cambiar foco de stop izquierdo",
    "Revisar ruido en la suspensión delantera",
    "Cambiar plumas del parabrisas",
    "Revisar el aire acondicionado de la cabina",
    "Reparar la cerradura del furgón",
    "Cambiar la batería",
    "Revisar la luz de check engine",
    "Ajustar el freno de mano",
    "Cambiar la manguera del radiador",
    "Reparar el retrovisor derecho",
    "Revisar vibración en el volante a más de 80 km/h",
]


def seed_work_orders(
    db: Session,
    rng: random.Random,
    today: date,
    vehicles: list[Vehicle],
    records: list[MaintenanceRecord],
    mechanics: list[User],
) -> None:
    """Órdenes del último mes: completadas, en curso, abiertas y alguna cancelada.

    Los mantenimientos que el taller interno hizo este mes salen de una orden
    completada, así que el registro lleva el número de la orden.
    """
    working = [v for v in vehicles if v.status == "active"]
    orders: list[tuple[date, WorkOrder]] = []

    def order(vehicle: Vehicle, opened: date, **fields) -> WorkOrder:
        new = WorkOrder(
            vehicle_id=vehicle.id,
            opened_at=at_local(opened, rng.randint(7, 11), rng.randint(0, 59)),
            **fields,
        )
        orders.append((opened, new))
        return new

    def repair_costs() -> dict:
        return {
            "labor_usd": Decimal(rng.randint(15, 80)),
            "parts_usd": Decimal(f"{rng.uniform(10, 300):.2f}"),
        }

    # Completadas: los mantenimientos recientes del taller interno y algunas reparaciones.
    recent = [
        r for r in records if r.shop == "Taller interno" and (today - r.performed_on).days <= 30
    ]
    vehicles_by_id = {v.id: v for v in vehicles}
    from_orders: list[tuple[MaintenanceRecord, WorkOrder]] = []
    for record in recent:
        opened = record.performed_on - timedelta(days=rng.randint(0, 2))
        labor = Decimal(f"{float(record.cost_usd) * 0.35:.2f}")
        completed = order(
            vehicles_by_id[record.vehicle_id],
            opened,
            plan_id=record.plan_id,
            description=KIND_LABELS[record.kind],
            priority=rng.choice(["medium", "medium", "high"]),
            status="completed",
            assignee_id=rng.choice(mechanics).id,
            labor_usd=labor,
            parts_usd=record.cost_usd - labor,
            started_at=at_local(record.performed_on, 8, rng.randint(0, 59)),
            completed_at=at_local(record.performed_on, rng.randint(12, 17), rng.randint(0, 59)),
        )
        from_orders.append((record, completed))
    for _ in range(6):
        day = today - timedelta(days=rng.randint(4, 30))
        order(
            rng.choice(working),
            day,
            description=rng.choice(REPAIRS),
            priority=rng.choice(["low", "medium", "high"]),
            status="completed",
            assignee_id=rng.choice(mechanics).id,
            started_at=at_local(day, 13, rng.randint(0, 59)),
            completed_at=at_local(day + timedelta(days=1), 11, rng.randint(0, 59)),
            **repair_costs(),
        )

    # En curso: esas unidades están en el taller.
    for vehicle in rng.sample(working, 3):
        day = today - timedelta(days=rng.randint(0, 3))
        vehicle.status = "in_shop"
        order(
            vehicle,
            day,
            description=rng.choice(REPAIRS),
            priority="high",
            status="in_progress",
            assignee_id=rng.choice(mechanics).id,
            started_at=at_local(day, 14, rng.randint(0, 59)),
            **repair_costs(),
        )

    # Abiertas: algunas todavía sin mecánico.
    for n in range(6):
        vehicle = rng.choice([v for v in working if v.status == "active"])
        order(
            vehicle,
            today - timedelta(days=rng.randint(0, 6)),
            description=rng.choice(REPAIRS),
            priority=rng.choice(["low", "medium"]),
            status="open",
            assignee_id=rng.choice(mechanics).id if n % 2 else None,
        )

    for _ in range(2):
        day = today - timedelta(days=rng.randint(8, 25))
        order(
            rng.choice(working),
            day,
            description=rng.choice(REPAIRS),
            priority="low",
            status="cancelled",
            cancelled_at=at_local(day + timedelta(days=1), 9, rng.randint(0, 59)),
        )

    orders.sort(key=lambda pair: pair[1].opened_at)
    for number, (_, work_order) in enumerate(orders, start=1):
        work_order.number = number
    for record, work_order in from_orders:
        record.notes = f"{work_order.code}: {work_order.description}"
    db.add_all(work_order for _, work_order in orders)


# Rutas desde cada sede: cuánto sale cada destino al sortear. Los km y las horas
# vienen de las carreteras (app/services/roads.py).
ROUTE_WEIGHTS = {
    "Cuenca": {"Guayaquil": 4, "Azogues": 3, "Machala": 2, "Loja": 2, "Paute": 2, "Gualaceo": 2},
    "Guayaquil": {"Machala": 4, "Cuenca": 3},
}


def routes_from(base: str) -> list[tuple[str, int, float, int]]:
    """(destino, km, horas, peso al sortear), del destino más frecuente al menos."""
    weights = ROUTE_WEIGHTS[base]
    found = [
        (r.destination, r.km, r.hours, weights[r.destination])
        for r in roads.destinations_from(base)
        if r.destination in weights
    ]
    return sorted(found, key=lambda r: -r[3])


# Días entre un viaje y el siguiente: los camiones salen más seguido.
TRIP_GAP_DAYS = {"heavy_truck": (1, 3), "light_truck": (1, 4), "van": (2, 6), "pickup": (3, 8)}


def seed_trips(
    db: Session,
    rng: random.Random,
    today: date,
    vehicles: list[Vehicle],
    assignments: list[Assignment],
) -> None:
    """Seis meses de viajes de ida y vuelta, con el conductor asignado en cada fecha.

    Cuatro vehículos están en ruta ahora mismo.
    """

    def driver_on(vehicle: Vehicle, day: date) -> int | None:
        for a in assignments:
            if a.vehicle_id == vehicle.id and a.starts_on <= day and (a.ends_on or day) >= day:
                return a.driver_id
        return None

    def trip(vehicle, driver_id, origin, destination, km, hours, day, hour, start_km) -> Trip:
        departed = at_local(day, hour, rng.randint(0, 59))
        client, cargo, weight_kg = pick_cargo(rng, origin, vehicle.type)
        return Trip(
            vehicle_id=vehicle.id,
            driver_id=driver_id,
            origin=origin,
            destination=destination,
            departed_at=departed,
            arrived_at=departed + timedelta(hours=hours * rng.uniform(0.9, 1.25)),
            start_km=start_km,
            end_km=start_km + km + rng.randint(-2, 6),
            client=client,
            cargo=cargo,
            weight_kg=weight_kg,
            created_at=departed,
        )

    trips = []
    on_the_road = rng.sample(
        [v for v in vehicles if v.status == "active" and driver_on(v, today)], 4
    )
    for vehicle in vehicles:
        if vehicle.status == "retired":
            continue
        last_day = today - timedelta(days=1)
        if vehicle.status == "out_of_service":
            last_day = today - timedelta(days=60)
        elif vehicle.status == "in_shop":
            last_day = today - timedelta(days=4)
        routes = routes_from(vehicle.base)
        day = today - timedelta(days=180)
        odometer = km_on(vehicle, day, today)
        while day < last_day:
            driver_id = driver_on(vehicle, day)
            destination, km, hours, _ = rng.choices(routes, weights=[r[3] for r in routes])[0]
            back = day if hours < 2 else day + timedelta(days=1)
            # El odómetro solo sube: cada viaje sale de donde quedó el anterior (más el
            # recorrido local), sin pasar del kilometraje que tiene hoy el vehículo.
            start_km = max(km_on(vehicle, day, today), odometer + rng.randint(5, 40))
            fits = start_km + 2 * km + 50 <= km_on(vehicle, last_day, today)
            if not fits or back > last_day:
                break
            if driver_id is None or driver_on(vehicle, back) != driver_id:
                day += timedelta(days=1)
                continue
            out = trip(vehicle, driver_id, vehicle.base, destination, km, hours, day, 6, start_km)
            ret = trip(
                vehicle, driver_id, destination, vehicle.base, km, hours, back, 14,
                out.end_km + rng.randint(0, 15),
            )
            trips += [out, ret]
            odometer = ret.end_km
            day = back + timedelta(days=rng.randint(*TRIP_GAP_DAYS[vehicle.type]))

        if vehicle in on_the_road:
            destination, km, hours, _ = routes[0]
            departed = utcnow() - timedelta(minutes=rng.randint(30, 150))
            client, cargo, weight_kg = pick_cargo(rng, vehicle.base, vehicle.type)
            trips.append(
                Trip(
                    vehicle_id=vehicle.id,
                    driver_id=driver_on(vehicle, today),
                    origin=vehicle.base,
                    destination=destination,
                    departed_at=departed,
                    start_km=vehicle.odometer_km,
                    client=client,
                    cargo=cargo,
                    weight_kg=weight_kg,
                    created_at=departed,
                )
            )
    db.add_all(trips)


def main() -> None:
    rng = random.Random(2026)
    today = local_today()
    with SessionLocal() as db:
        reset(db)
        users = seed_users(db)
        vehicles = seed_vehicles(db, rng, today)
        db.flush()
        plans = seed_maintenance_plans(db, rng, today, vehicles)
        db.flush()
        records = seed_maintenance_records(db, rng, today, plans, vehicles)
        seed_odometer_readings(db, rng, today, vehicles)
        drivers = seed_drivers(db, rng, today)
        db.flush()
        assignments = seed_assignments(db, rng, today, vehicles, drivers)
        mechanics = [u for u in users if u.role == "mechanic"]
        seed_work_orders(db, rng, today, vehicles, records, mechanics)
        seed_trips(db, rng, today, vehicles, assignments)
        db.commit()
    print(f"Datos de prueba cargados. Contraseña de los usuarios demo: {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
