// Arma los doce documentos del ejercicio del OCR.
//
//   node generar.ts --sin-fotos        HTML, PNG limpios y claves; no llama a OpenRouter
//   node generar.ts                    además, la foto de cada uno (Nano Banana 2)
//   node generar.ts --solo 03,07       solo esos documentos
//   node generar.ts --modelo pro       con Nano Banana Pro
//   node generar.ts --base otra.db     otra base (por omisión, server/rumbo.db)
//
// Corre desde docs/curso/ocr/, después de npm install (Playwright) y con la base
// sembrada (npm run seed en la raíz).

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { chromium, type Browser } from "playwright";
import { construirCasos, rucSociedad, talleres, type Clave, type Vehiculo } from "./casos.ts";
import { fotografiar, MODELOS_FOTO } from "./openrouter.ts";
import { llenar } from "./plantilla.ts";

const AQUI = import.meta.dirname;
const REPO = path.resolve(AQUI, "../../..");
// 200 puntos por pulgada: el CSS mide en píxeles de 96 por pulgada.
const ESCALA = 200 / 96;

const { values: opciones } = parseArgs({
  options: {
    "sin-fotos": { type: "boolean", default: false },
    solo: { type: "string" },
    modelo: { type: "string", default: "flash" },
    base: { type: "string", default: path.join(REPO, "server/rumbo.db") },
    hoy: { type: "string" },
  },
});

/** «Hoy» en Ecuador, como en el backend: nunca la fecha del servidor. */
function hoyEnEcuador(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
}

function leerFlota(archivo: string): Vehiculo[] {
  if (!fs.existsSync(archivo)) throw new Error(`No existe ${archivo}: siembra la base con npm run seed`);
  const db = new DatabaseSync(archivo, { readOnly: true });
  const filas = db
    .prepare(
      `select plate, make, model, year, type, base, odometer_km from vehicles
       where status in ('active', 'in_shop') order by plate`,
    )
    .all() as Vehiculo[];
  db.close();
  return filas.map((f) => ({ ...f }));
}

const km = (n: number) => n.toLocaleString("es-EC").replace(/,/g, ".");
const fechaTexto = (dia: string) => dia.split("-").reverse().join("/");

/** Lo que la plantilla muestra: la clave, más lo que solo sirve para dibujar el papel. */
function vista(clave: Clave, marca: string) {
  const taller = Object.values(talleres("Cuenca")).concat(Object.values(talleres("Guayaquil")))
    .find((t) => t.nombre === clave.taller);
  return {
    ...clave,
    ruc: clave.ruc_taller,
    direccion: taller?.direccion ?? "",
    telefono: taller?.telefono ?? "",
    taller_mayusculas: clave.taller.toUpperCase(),
    cliente: "Transportes Rumbo Austral",
    ruc_cliente: rucSociedad("01", 300_112),
    codigo_cliente: "004381",
    asesor: "D. Merchán",
    codigo_mo: clave.numero.slice(-4),
    marca,
    mano_de_obra: clave.mano_de_obra_usd,
    repuestos: clave.repuestos_usd,
    subtotal: clave.subtotal_usd,
    iva: clave.iva_usd,
    fecha_texto: fechaTexto(clave.fecha),
    km_texto: km(clave.kilometraje),
    total_mostrado: clave.total_impreso_usd ?? clave.total_usd,
    otra_placa: clave.otra_placa ?? "",
    cortado: clave.campos_tapados.length > 0,
    lineas: clave.lineas.map((l, i) => ({ ...l, codigo: `${marca.slice(0, 3).toUpperCase()}-${7100 + i * 37}` })),
  };
}

// Cada foto cambia la luz, el ángulo y la superficie, para que no salgan iguales.
const LUCES = ["weak cold fluorescent tube light", "a single warm bulb from the side", "grey daylight from a dirty window", "dim light with the phone's shadow on one corner"];
const SUPERFICIES = ["a greasy metal workbench", "the dashboard of a truck", "a wooden desk with a coffee ring", "a clipboard held in one hand"];

function instruccion(n: number): string {
  return [
    "Photograph this exact paper document as if taken with a phone camera by a fleet manager in a dim workshop:",
    `${LUCES[n % LUCES.length]}, the paper on ${SUPERFICIES[(n * 3) % SUPERFICIES.length]},`,
    `a small tilt of about ${5 + ((n * 7) % 11)} degrees, mild perspective, slight blur at one edge.`,
    "Keep every word, number and line of the document exactly as it is: do not add, remove or change any text.",
  ].join(" ");
}

/** Convierte cualquier imagen a JPG de calidad 85 con el mismo Chromium. */
async function aJpg(navegador: Browser, bytes: Buffer, tipo: string): Promise<Buffer> {
  const pagina = await navegador.newPage();
  await pagina.setContent(`<img id="f" src="data:${tipo};base64,${bytes.toString("base64")}" style="display:block">`);
  const foto = await pagina.locator("#f").screenshot({ type: "jpeg", quality: 85 });
  await pagina.close();
  return foto;
}

type Costo = { documento: string; modelo: string; costo: number };

function escribirCostos(costos: Costo[]): void {
  const total = costos.reduce((acc, c) => acc + c.costo, 0);
  const filas = costos.map((c) => `| ${c.documento} | \`${c.modelo}\` | ${c.costo.toFixed(4)} |`);
  fs.writeFileSync(
    path.join(AQUI, "costos.md"),
    ["# Costo de las fotos", "", "| Documento | Modelo | USD |", "|---|---|---|", ...filas, "", `**Total: ${total.toFixed(4)} USD**`, ""].join("\n"),
  );
  fs.writeFileSync(path.join(AQUI, "costos.json"), JSON.stringify(costos, null, 2));
}

async function main(): Promise<void> {
  const modelo = MODELOS_FOTO[opciones.modelo as keyof typeof MODELOS_FOTO];
  if (!modelo) throw new Error(`--modelo tiene que ser ${Object.keys(MODELOS_FOTO).join(" o ")}`);
  const flota = leerFlota(path.resolve(opciones.base));
  const marcas = new Map(flota.map((v) => [`${v.make} ${v.model} ${v.year}`, v.make]));
  const casos = construirCasos(flota, opciones.hoy ?? hoyEnEcuador());
  const solo = opciones.solo?.split(",").map((s) => s.padStart(2, "0"));
  const elegidos = casos.filter((c) => !solo || solo.includes(c.documento.slice(0, 2)));

  fs.mkdirSync(path.join(AQUI, "limpios"), { recursive: true });
  const costosPrevios: Costo[] = fs.existsSync(path.join(AQUI, "costos.json"))
    ? JSON.parse(fs.readFileSync(path.join(AQUI, "costos.json"), "utf8"))
    : [];
  const costos = new Map(costosPrevios.map((c) => [c.documento, c]));

  const navegador = await chromium.launch();
  try {
    for (const clave of elegidos) {
      const plantilla = fs.readFileSync(path.join(AQUI, "plantillas", `${clave.formato}.html`), "utf8");
      const html = llenar(plantilla, vista(clave, marcas.get(clave.vehiculo) ?? "Chevrolet"));
      fs.writeFileSync(path.join(AQUI, "limpios", `${clave.documento}.html`), html);
      fs.writeFileSync(path.join(AQUI, `${clave.documento}.json`), `${JSON.stringify(clave, null, 2)}\n`);

      const pagina = await navegador.newPage({ deviceScaleFactor: ESCALA });
      await pagina.setContent(html, { waitUntil: "networkidle" });
      await pagina.evaluate(() => document.fonts.ready);
      const limpio = await pagina.locator(".hoja").screenshot({ type: "png" });
      await pagina.close();
      fs.writeFileSync(path.join(AQUI, "limpios", `${clave.documento}.png`), limpio);
      console.log(`${clave.documento}: limpio (${clave.caso}, ${clave.placa})`);

      if (opciones["sin-fotos"]) continue;
      const foto = await fotografiar(modelo, instruccion(Number(clave.documento.slice(0, 2))), limpio);
      fs.writeFileSync(path.join(AQUI, `${clave.documento}.jpg`), await aJpg(navegador, foto.bytes, foto.tipo));
      costos.set(clave.documento, { documento: clave.documento, modelo, costo: foto.costo });
      escribirCostos([...costos.values()].sort((a, b) => a.documento.localeCompare(b.documento)));
      console.log(`${clave.documento}: foto, ${foto.costo.toFixed(4)} USD`);
    }
  } finally {
    await navegador.close();
  }
}

await main();
