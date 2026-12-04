// Las lecturas del odómetro. El kilometraje del vehículo es el de su lectura más
// reciente; las lecturas de viajes y de mantenimiento no pasan por aquí: cada
// área dice qué regla usa.

import { and, desc, eq, gt, lte } from "drizzle-orm";
import { utcNow } from "../clock.ts";
import type { Tx } from "../db/index.ts";
import { odometer_readings, vehicles, type OdometerSource } from "../db/schema.ts";
import { fail } from "../errors.ts";
import type { Vehicle } from "./vehicles.ts";

export type OdometerReading = typeof odometer_readings.$inferSelect;

// Un salto mayor es casi seguro un error de tipeo, y no se podría corregir: el
// odómetro no retrocede.
export const MAX_JUMP_KM = 20_000;

/** 422 si `km` pasa por más de MAX_JUMP_KM al kilometraje actual del vehículo. */
export function checkJump(tx: Tx, vehicleId: number, km: number): void {
  const current = tx.select({ km: vehicles.odometer_km }).from(vehicles).where(eq(vehicles.id, vehicleId)).get();
  if (current && km > current.km + MAX_JUMP_KM) {
    fail(422, `El kilometraje no puede superar en más de ${MAX_JUMP_KM} km al actual (${current.km} km)`);
  }
}

/**
 * Registra una lectura. El odómetro no retrocede: la lectura no puede ser menor que
 * la más reciente en su fecha o antes (plan §8.16). Una lectura con fecha anterior
 * a la última se guarda en el historial, pero no cambia el kilometraje actual.
 */
export function recordReading(
  tx: Tx,
  vehicle: Vehicle,
  readingKm: number,
  recordedAt: Date = utcNow(),
  source: OdometerSource = "manual",
): OdometerReading {
  const ofVehicle = eq(odometer_readings.vehicle_id, vehicle.id);
  const previous = tx
    .select()
    .from(odometer_readings)
    .where(and(ofVehicle, lte(odometer_readings.recorded_at, recordedAt)))
    .orderBy(desc(odometer_readings.recorded_at), desc(odometer_readings.id))
    .limit(1)
    .get();
  if (previous && readingKm < previous.reading_km) {
    fail(422, `La lectura no puede ser menor que la anterior (${previous.reading_km} km)`);
  }
  checkJump(tx, vehicle.id, readingKm);

  const reading = tx
    .insert(odometer_readings)
    .values({ vehicle_id: vehicle.id, reading_km: readingKm, recorded_at: recordedAt, source })
    .returning()
    .get();
  const later = tx
    .select({ id: odometer_readings.id })
    .from(odometer_readings)
    .where(and(ofVehicle, gt(odometer_readings.recorded_at, recordedAt)))
    .limit(1)
    .get();
  if (!later) tx.update(vehicles).set({ odometer_km: readingKm }).where(eq(vehicles.id, vehicle.id)).run();
  return reading;
}

/** La lectura como la devuelve la API, siempre en UTC con Z. */
export function readingOut(reading: OdometerReading) {
  return {
    id: reading.id,
    reading_km: reading.reading_km,
    recorded_at: reading.recorded_at.toISOString(),
    source: reading.source,
  };
}
