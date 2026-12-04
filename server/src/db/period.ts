import { and, gte, lt, type SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { addDays, startOfLocalDay } from "../clock.ts";

// Los filtros `from` y `to` de las listas: días de Ecuador (`YYYY-MM-DD`), los dos
// incluidos. Sin ninguno de los dos, no filtran: devuelven `undefined`.

export type Period = { from?: string | undefined; to?: string | undefined };

/**
 * Una fecha-hora dentro del periodo. Desde las 00:00 de Ecuador de `from` hasta,
 * sin incluirlas, las 00:00 de Ecuador del día siguiente a `to`. Las fechas-hora se
 * guardan como texto ISO con `Z`, que compara bien como texto.
 */
export function instantIn(column: SQLiteColumn, { from, to }: Period): SQL | undefined {
  if (!from && !to) return undefined;
  return and(
    from ? gte(column, startOfLocalDay(from)) : undefined,
    to ? lt(column, startOfLocalDay(addDays(to, 1))) : undefined,
  );
}
