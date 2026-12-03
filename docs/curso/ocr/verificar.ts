// Lee cada foto con un modelo con visión y la compara con su clave de respuestas.
//
//   node verificar.ts            las doce
//   node verificar.ts --solo 03  solo esa
//
// Escribe verificacion.md. Un campo que no calza no siempre es un error del generador
// de imágenes: mira la foto antes de repetirla (fase 5, §6).

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import type { Clave } from "./casos.ts";
import { leer, MODELO_LECTOR } from "./openrouter.ts";

const AQUI = import.meta.dirname;
const { values: opciones } = parseArgs({ options: { solo: { type: "string" } } });

const CAMPOS = ["taller", "fecha", "placa", "kilometraje", "mano_de_obra_usd", "repuestos_usd", "total_usd"] as const;

/** Lo que tiene que decir el papel en cada campo. El total es el impreso, aunque esté mal. */
function esperado(clave: Clave, campo: (typeof CAMPOS)[number]): string {
  if (campo === "total_usd") return clave.total_impreso_usd ?? clave.total_usd;
  return String(clave[campo]);
}

/** Compara sin fijarse en mayúsculas, espacios, tildes ni el signo de dólar. */
function normal(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[\s$]/g, "")
    .toLowerCase();
}

function calza(campo: string, leido: unknown, debe: string): boolean {
  if (campo.endsWith("_usd")) return Number(String(leido).replace(/[^\d.]/g, "")) === Number(debe);
  if (campo === "kilometraje") return Number(String(leido).replace(/\D/g, "")) === Number(debe);
  return normal(leido) === normal(debe);
}

async function main(): Promise<void> {
  const solo = opciones.solo?.split(",").map((s) => s.padStart(2, "0"));
  const claves = fs
    .readdirSync(AQUI)
    .filter((f) => /^\d\d-.+\.json$/.test(f) && (!solo || solo.includes(f.slice(0, 2))))
    .sort();
  const filas: string[] = [];
  let aciertos = 0;
  let comparados = 0;
  let costo = 0;

  for (const archivo of claves) {
    const clave = JSON.parse(fs.readFileSync(path.join(AQUI, archivo), "utf8")) as Clave;
    const foto = path.join(AQUI, `${clave.documento}.jpg`);
    if (!fs.existsSync(foto)) {
      filas.push(`| ${clave.documento} | — | sin foto |`);
      continue;
    }
    const lectura = await leer(fs.readFileSync(foto), "image/jpeg");
    costo += lectura.costo;
    const fallos: string[] = [];
    for (const campo of CAMPOS) {
      if (clave.campos_tapados.includes(campo)) continue;
      comparados++;
      const leido = lectura.campos[campo];
      if (calza(campo, leido, esperado(clave, campo))) aciertos++;
      else fallos.push(`${campo}: leyó «${leido}», dice «${esperado(clave, campo)}»`);
    }
    filas.push(`| ${clave.documento} | ${clave.caso} | ${fallos.length ? fallos.join("<br>") : "todo calza"} |`);
    console.log(`${clave.documento}: ${fallos.length ? `${fallos.length} campos no calzan` : "todo calza"}`);
  }

  const informe = [
    "# Verificación de las fotos",
    "",
    `Lector: \`${MODELO_LECTOR}\`, sin ningún ajuste. Es la línea de base del ejercicio.`,
    "",
    "| Documento | Caso | Resultado |",
    "|---|---|---|",
    ...filas,
    "",
    `**${aciertos} de ${comparados} campos calzan.** Costo de la lectura: ${costo.toFixed(4)} USD.`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(AQUI, "verificacion.md"), informe);
}

await main();
