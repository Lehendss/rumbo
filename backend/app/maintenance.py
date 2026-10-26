# -*- coding: utf-8 -*-
"""
Mantenimiento de la flota.

Cada vehiculo tiene uno o varios planes de mantenimiento ("cambio de aceite cada
10000 km o 6 meses"). Este modulo habla directo con SQLite.
"""
import calendar
import datetime
import logging
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.auth import current_user, require_role
from app.config import settings

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])

KINDS = {
    "oil": "Cambio de aceite y filtros",
    "brakes": "Frenos",
    "clutch": "Embrague",
    "tires": "Llantas",
    "alignment": "Alineación y balanceo",
    "general": "Revisión general",
}

# Planes por defecto segun el tipo de vehiculo: (tipo, cada km, cada meses).
# Frenos y embrague con intervalos mas cortos que los del fabricante porque las
# unidades hacen rutas de sierra (Cuenca - Guayaquil, Cuenca - Loja).
DEFAULT_PLANS = {
    "heavy_truck": [
        ("oil", 10000, 4),
        ("brakes", 20000, 6),
        ("clutch", 60000, None),
        ("tires", 60000, None),
        ("alignment", 15000, 6),
        ("general", 30000, 12),
    ],
    "light_truck": [
        ("oil", 7000, 4),
        ("brakes", 20000, 6),
        ("clutch", 50000, None),
        ("tires", 50000, None),
        ("alignment", 10000, 6),
        ("general", 20000, 12),
    ],
    "van": [
        ("oil", 8000, 6),
        ("brakes", 25000, 12),
        ("tires", 45000, None),
        ("alignment", 10000, 6),
        ("general", 20000, 12),
    ],
    "pickup": [
        ("oil", 5000, 6),
        ("brakes", 25000, 12),
        ("tires", 45000, None),
        ("alignment", 10000, 6),
        ("general", 20000, 12),
    ],
}

PLAN_FIELDS = ["kind", "interval_km", "interval_months", "last_done_on", "last_done_km"]

# Un plan esta "por vencer" si le faltan estos dias o estos km.
DUE_SOON_DAYS = 15
DUE_SOON_KM = 1000

STATUS_OK = "ok"
STATUS_DUE_SOON = "due_soon"
STATUS_OVERDUE = "overdue"
STATUS_ORDER = {STATUS_OVERDUE: 0, STATUS_DUE_SOON: 1, STATUS_OK: 2}


def get_connection():
    conn = sqlite3.connect(str(settings.database_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


class MaintenanceRepository(object):

    def __init__(self, conn=None):
        if conn == None:
            conn = get_connection()
        self.conn = conn

    def close(self):
        try:
            self.conn.close()
        except:
            pass

    def get_vehicle(self, vehicle_id):
        cur = self.conn.cursor()
        cur.execute("SELECT * FROM vehicles WHERE id = ?", (vehicle_id,))
        row = cur.fetchone()
        cur.close()
        return row

    def get_plan(self, plan_id):
        cur = self.conn.cursor()
        cur.execute("SELECT * FROM maintenance_plans WHERE id = ?", (plan_id,))
        row = cur.fetchone()
        cur.close()
        return row

    def plans_for_vehicle(self, vehicle_id):
        cur = self.conn.cursor()
        cur.execute(
            "SELECT * FROM maintenance_plans WHERE vehicle_id = ? ORDER BY id", (vehicle_id,)
        )
        rows = cur.fetchall()
        cur.close()
        return rows

    def insert_plan(self, vehicle_id, kind, interval_km, interval_months, last_done_on,
                    last_done_km):
        cur = self.conn.cursor()
        cur.execute(
            "INSERT INTO maintenance_plans (vehicle_id, kind, interval_km, interval_months, "
            "last_done_on, last_done_km, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (vehicle_id, kind, interval_km, interval_months, last_done_on, last_done_km,
             datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S.%f")),
        )
        self.conn.commit()
        plan_id = cur.lastrowid
        cur.close()
        return plan_id

    def all_plans(self, q=None):
        """Planes de toda la flota (sin los vehiculos dados de baja)."""
        sql = ("SELECT p.*, v.plate, v.make, v.model, v.odometer_km "
               "FROM maintenance_plans p JOIN vehicles v ON v.id = p.vehicle_id "
               "WHERE v.status != 'retired'")
        if q:
            sql = sql + " AND v.plate LIKE '%%%s%%'" % q.upper()
        cur = self.conn.cursor()
        cur.execute(sql)
        rows = cur.fetchall()
        cur.close()
        return rows

    def update_plan(self, plan_id, fields):
        keys = [k for k in PLAN_FIELDS if k in fields]
        if len(keys) == 0:
            return
        sql = "UPDATE maintenance_plans SET %s WHERE id = ?" % ", ".join(
            ["%s = ?" % k for k in keys])
        values = [fields[k] for k in keys]
        values.append(plan_id)
        cur = self.conn.cursor()
        cur.execute(sql, values)
        self.conn.commit()
        cur.close()

    def delete_plan(self, plan_id):
        cur = self.conn.cursor()
        cur.execute("DELETE FROM maintenance_plans WHERE id = ?", (plan_id,))
        self.conn.commit()
        cur.close()

    def records_for_vehicle(self, vehicle_id):
        cur = self.conn.cursor()
        cur.execute(
            "SELECT * FROM maintenance_records WHERE vehicle_id = ? "
            "ORDER BY performed_on DESC, id DESC", (vehicle_id,))
        rows = cur.fetchall()
        cur.close()
        return rows

    def get_record(self, record_id):
        cur = self.conn.cursor()
        cur.execute("SELECT * FROM maintenance_records WHERE id = ?", (record_id,))
        row = cur.fetchone()
        cur.close()
        return row

    def insert_record(self, plan, performed_on, odometer_km, shop, cost_usd, notes):
        """Guarda el registro, reinicia el plan y, si hace falta, sube el km del vehiculo."""
        cur = self.conn.cursor()
        cur.execute(
            "INSERT INTO maintenance_records (plan_id, vehicle_id, kind, performed_on, "
            "odometer_km, shop, cost_usd, notes, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (plan["id"], plan["vehicle_id"], plan["kind"], performed_on, odometer_km, shop,
             cost_usd, notes, datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S.%f")),
        )
        record_id = cur.lastrowid
        # un registro atrasado (de antes del ultimo servicio) no reinicia el plan
        cur.execute(
            "UPDATE maintenance_plans SET last_done_on = ?, last_done_km = ? "
            "WHERE id = ? AND last_done_on <= ?",
            (performed_on, odometer_km, plan["id"], performed_on))
        cur.execute(
            "UPDATE vehicles SET odometer_km = ? WHERE id = ? AND odometer_km < ?",
            (odometer_km, plan["vehicle_id"], odometer_km))
        if cur.rowcount > 0:
            # el km del vehiculo subio: dejarlo en el historial de lecturas
            cur.execute(
                "INSERT INTO odometer_readings (vehicle_id, reading_km, recorded_at, source) "
                "VALUES (?, ?, ?, 'maintenance')",
                (plan["vehicle_id"], odometer_km,
                 datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S.%f")))
        self.conn.commit()
        cur.close()
        return record_id


def add_months(d, months):
    month = d.month - 1 + months
    year = d.year + month // 12
    month = month % 12 + 1
    day = min(d.day, calendar.monthrange(year, month)[1])
    return datetime.date(year, month, day)


def compute_status(plan, current_km, today=None):
    """Proximo vencimiento de un plan: por fecha, por km o por lo que ocurra primero."""
    if today == None:
        today = datetime.date.today()
    result = {
        "next_due_on": None,
        "next_due_km": None,
        "days_left": None,
        "km_left": None,
        "status": STATUS_OK,
    }
    overdue = False
    due_soon = False

    if plan["interval_months"]:
        last_done_on = plan["last_done_on"]
        if not isinstance(last_done_on, datetime.date):
            last_done_on = parse_date(last_done_on)
        next_due_on = add_months(last_done_on, plan["interval_months"])
        days_left = (next_due_on - today).days
        result["next_due_on"] = next_due_on.isoformat()
        result["days_left"] = days_left
        if days_left < 0:
            overdue = True
        elif days_left <= DUE_SOON_DAYS:
            due_soon = True

    if plan["interval_km"]:
        next_due_km = plan["last_done_km"] + plan["interval_km"]
        km_left = next_due_km - current_km
        result["next_due_km"] = next_due_km
        result["km_left"] = km_left
        if km_left < 0:
            overdue = True
        elif km_left <= DUE_SOON_KM:
            due_soon = True

    if overdue:
        result["status"] = STATUS_OVERDUE
    elif due_soon:
        result["status"] = STATUS_DUE_SOON
    return result


def urgency(plan):
    days = plan["days_left"]
    if days == None:
        days = 99999
    km = plan["km_left"]
    if km == None:
        km = 9999999
    return (STATUS_ORDER[plan["status"]], days, km)


def record_to_dict(row):
    d = dict(row)
    d["kind_label"] = KINDS.get(row["kind"], row["kind"])
    d["cost_usd"] = "%.2f" % float(row["cost_usd"])
    return d


def plan_to_dict(row, extra={}):
    d = {}
    for k in row.keys():
        d[k] = row[k]
    d["kind_label"] = KINDS.get(row["kind"], row["kind"])
    d.update(extra)
    return d


def parse_date(value):
    if value == None or value == "":
        return None
    try:
        return datetime.datetime.strptime(value, "%Y-%m-%d").date()
    except:
        raise HTTPException(status_code=422, detail="Fecha inválida: %s" % value)


def parse_positive_int(data, key, name):
    value = data.get(key)
    if value == None or value == "":
        return None
    try:
        value = int(value)
    except:
        raise HTTPException(status_code=422, detail="%s debe ser un número" % name)
    if value <= 0:
        raise HTTPException(status_code=422, detail="%s debe ser mayor que cero" % name)
    return value


def clean_plan(data, vehicle):
    """Valida los datos de un plan que vienen del formulario."""
    if data.get("kind") not in KINDS:
        raise HTTPException(status_code=422, detail="Tipo de mantenimiento inválido")
    interval_km = parse_positive_int(data, "interval_km", "El intervalo en km")
    interval_months = parse_positive_int(data, "interval_months", "El intervalo en meses")
    if interval_km == None and interval_months == None:
        raise HTTPException(status_code=422,
                            detail="El plan necesita un intervalo en km, en meses o ambos")
    last_done_on = parse_date(data.get("last_done_on"))
    if last_done_on == None:
        last_done_on = datetime.date.today()
    last_done_km = data.get("last_done_km")
    if last_done_km == None or last_done_km == "":
        last_done_km = vehicle["odometer_km"]
    try:
        last_done_km = int(last_done_km)
    except:
        raise HTTPException(status_code=422, detail="El kilometraje debe ser un número")
    return {
        "kind": data["kind"],
        "interval_km": interval_km,
        "interval_months": interval_months,
        "last_done_on": last_done_on.isoformat(),
        "last_done_km": last_done_km,
    }


@router.get("/kinds")
async def list_kinds(user=Depends(current_user)):
    return [{"value": k, "label": KINDS[k]} for k in KINDS]


@router.get("/vehicles/{vehicle_id}/plans")
async def vehicle_plans(vehicle_id: int, user=Depends(current_user)):
    repo = MaintenanceRepository()
    try:
        vehicle = repo.get_vehicle(vehicle_id)
        if vehicle == None:
            raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        plans = []
        for p in repo.plans_for_vehicle(vehicle_id):
            plans.append(plan_to_dict(p, compute_status(p, vehicle["odometer_km"])))
        return plans
    finally:
        repo.close()


@router.get("/plans")
async def fleet_plans(
    q: str = None,
    status: str = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    user=Depends(current_user),
):
    """Mantenimientos de toda la flota, del mas urgente al menos urgente."""
    repo = MaintenanceRepository()
    try:
        plans = []
        for p in repo.all_plans(q):
            plan = plan_to_dict(p, compute_status(p, p["odometer_km"]))
            if status and plan["status"] != status:
                continue
            plans.append(plan)
        plans.sort(key=urgency)
        # El estado se calcula aquí y no en SQL: se pagina después de filtrar y ordenar.
        start = (page - 1) * page_size
        return {
            "items": plans[start : start + page_size],
            "total": len(plans),
            "page": page,
            "page_size": page_size,
        }
    finally:
        repo.close()


@router.post("/vehicles/{vehicle_id}/plans", status_code=201)
async def create_plan(vehicle_id: int, request: Request,
                      user=Depends(require_role("admin", "fleet_manager"))):
    data = await request.json()
    repo = MaintenanceRepository()
    try:
        vehicle = repo.get_vehicle(vehicle_id)
        if vehicle == None:
            raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        plan = clean_plan(data, vehicle)
        plan_id = repo.insert_plan(vehicle_id, plan["kind"], plan["interval_km"],
                                   plan["interval_months"], plan["last_done_on"],
                                   plan["last_done_km"])
        log.info("Plan %s creado para el vehiculo %s" % (plan_id, vehicle["plate"]))
        return plan_to_dict(repo.get_plan(plan_id))
    finally:
        repo.close()


@router.post("/vehicles/{vehicle_id}/plans/defaults", status_code=201)
async def create_default_plans(vehicle_id: int,
                               user=Depends(require_role("admin", "fleet_manager"))):
    """Crea los planes por defecto del tipo de vehiculo. No duplica los que ya tiene."""
    repo = MaintenanceRepository()
    try:
        vehicle = repo.get_vehicle(vehicle_id)
        if vehicle == None:
            raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        existing = [p["kind"] for p in repo.plans_for_vehicle(vehicle_id)]
        today = datetime.date.today().isoformat()
        for kind, interval_km, interval_months in DEFAULT_PLANS.get(vehicle["type"], []):
            if kind in existing:
                continue
            repo.insert_plan(vehicle_id, kind, interval_km, interval_months, today,
                             vehicle["odometer_km"])
        return [plan_to_dict(p) for p in repo.plans_for_vehicle(vehicle_id)]
    finally:
        repo.close()


@router.put("/plans/{plan_id}")
async def update_plan(plan_id: int, request: Request,
                      user=Depends(require_role("admin", "fleet_manager"))):
    data = await request.json()
    repo = MaintenanceRepository()
    try:
        plan = repo.get_plan(plan_id)
        if plan == None:
            raise HTTPException(status_code=404, detail="Plan no encontrado")
        vehicle = repo.get_vehicle(plan["vehicle_id"])
        repo.update_plan(plan_id, clean_plan(data, vehicle))
        return plan_to_dict(repo.get_plan(plan_id))
    finally:
        repo.close()


@router.delete("/plans/{plan_id}", status_code=204)
async def delete_plan(plan_id: int,
                      user=Depends(require_role("admin", "fleet_manager"))):
    repo = MaintenanceRepository()
    try:
        if repo.get_plan(plan_id) == None:
            raise HTTPException(status_code=404, detail="Plan no encontrado")
        repo.delete_plan(plan_id)
    finally:
        repo.close()


def register_record(plan_id, performed_on, odometer_km, shop, cost_usd, notes="", conn=None):
    """Registra un mantenimiento realizado. Devuelve el registro como diccionario."""
    repo = MaintenanceRepository(conn)
    try:
        plan = repo.get_plan(plan_id)
        if plan == None:
            raise HTTPException(status_code=404, detail="Plan no encontrado")
        if not isinstance(performed_on, datetime.date):
            performed_on = parse_date(performed_on)
        if performed_on == None:
            raise HTTPException(status_code=422, detail="Falta la fecha del mantenimiento")
        if performed_on > datetime.date.today():
            raise HTTPException(status_code=422, detail="La fecha no puede ser futura")
        try:
            odometer_km = int(odometer_km)
            cost_usd = round(float(cost_usd), 2)
        except:
            raise HTTPException(status_code=422, detail="Kilometraje o costo inválido")
        if odometer_km < 0 or cost_usd < 0:
            raise HTTPException(status_code=422, detail="Kilometraje o costo inválido")
        if shop == None or shop.strip() == "":
            raise HTTPException(status_code=422, detail="Indique el taller")
        record_id = repo.insert_record(plan, performed_on.isoformat(), odometer_km,
                                       shop.strip(), cost_usd, (notes or "").strip())
        log.info("Mantenimiento %s registrado (plan %s)" % (record_id, plan_id))
        return record_to_dict(repo.get_record(record_id))
    finally:
        if conn == None:
            repo.close()


@router.get("/vehicles/{vehicle_id}/records")
async def vehicle_records(vehicle_id: int, user=Depends(current_user)):
    repo = MaintenanceRepository()
    try:
        if repo.get_vehicle(vehicle_id) == None:
            raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        return [record_to_dict(r) for r in repo.records_for_vehicle(vehicle_id)]
    finally:
        repo.close()


@router.post("/records", status_code=201)
async def create_record(request: Request, user=Depends(current_user)):
    data = await request.json()
    return register_record(data.get("plan_id"), data.get("performed_on"),
                           data.get("odometer_km"), data.get("shop"), data.get("cost_usd"),
                           data.get("notes"))
