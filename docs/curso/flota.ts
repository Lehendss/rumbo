// La lista de la flota para el prompt de precios, sacada de la base.
//
//   node docs/curso/flota.ts                  # con server/rumbo.db
//   node docs/curso/flota.ts otra/rumbo.db    # con otra base
//
// Imprime la tabla en Markdown y los conteos por sede. Abre la base en solo lectura.

import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DEFAULT_DB = path.resolve(import.meta.dirname, "../../server/rumbo.db");

const TYPES: Record<string, string> = {
  heavy_truck: "Camión pesado",
  light_truck: "Camión liviano",
  van: "Furgoneta",
  pickup: "Camioneta",
};
const STATUSES: Record<string, string> = {
  active: "Activo",
  in_shop: "En taller",
  out_of_service: "Fuera de servicio",
};

type Row = {
  plate: string;
  make: string;
  model: string;
  year: number;
  type: string;
  base: string;
  odometer_km: number;
  status: string;
};

// 351380 → 351.380, como se escriben los miles en Ecuador.
const km = (value: number) => value.toLocaleString("es-EC", { useGrouping: "always" });

const db = new DatabaseSync(process.argv[2] ?? DEFAULT_DB, { readOnly: true });
const rows = db
  .prepare(
    `select plate, make, model, year, type, base, odometer_km, status
       from vehicles where status <> 'retired' order by plate`,
  )
  .all() as Row[];

console.log("| Placa | Vehículo | Año | Tipo | Sede | Kilometraje (km) | Estado |");
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const v of rows) {
  console.log(
    `| ${v.plate} | ${v.make} ${v.model} | ${v.year} | ${TYPES[v.type]} | ${v.base} | ${km(v.odometer_km)} | ${STATUSES[v.status]} |`,
  );
}

const bases = new Map<string, number>();
for (const v of rows) bases.set(v.base, (bases.get(v.base) ?? 0) + 1);
console.log();
console.log(`Total: ${rows.length}`);
for (const [base, count] of [...bases].sort()) console.log(`${base}: ${count}`);
