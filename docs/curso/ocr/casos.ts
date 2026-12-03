// Los doce documentos del ejercicio del OCR: qué taller, qué vehículo, qué trabajo,
// cuánto cuesta y qué trampa tiene cada uno. Todo sale de la base sembrada y de una
// semilla fija: con la misma base y el mismo día, salen los mismos documentos.

export type Vehiculo = {
  plate: string;
  make: string;
  model: string;
  year: number;
  type: "heavy_truck" | "light_truck" | "van" | "pickup";
  base: "Cuenca" | "Guayaquil";
  odometer_km: number;
};

export type Formato = "merced" | "frenos" | "llantas" | "concesionario";

export type Caso =
  | "normal"
  | "letra_a_mano"
  | "placa_inexistente"
  | "suma_no_cuadra"
  | "papel_cortado"
  | "dos_vehiculos";

export type Linea = { detalle: string; cantidad: number; unitario: string; valor: string };

/** Lo que el papel dice de verdad. Los montos van como texto con dos decimales. */
export type Clave = {
  documento: string;
  formato: Formato;
  caso: Caso;
  taller: string;
  ruc_taller: string;
  numero: string;
  fecha: string; // YYYY-MM-DD
  placa: string;
  vehiculo: string;
  kilometraje: number;
  descripcion: string;
  lineas: Linea[];
  mano_de_obra_usd: string;
  repuestos_usd: string;
  subtotal_usd: string;
  iva_usd: string;
  total_usd: string;
  // Solo en «suma_no_cuadra»: el total que está impreso, que no es la suma.
  total_impreso_usd?: string;
  // Solo en «dos_vehiculos»: la segunda placa de la hoja.
  otra_placa?: string;
  // Campos que el papel no deja leer («papel_cortado»): no se comparan.
  campos_tapados: string[];
  resultado_esperado: string;
};

// Los mismos números que el seed (server/src/seed.ts, COSTS y COST_FACTOR). Están
// copiados y no importados: estos scripts no dependen del código del servidor.
const COSTS = {
  oil: [70, 140],
  brakes: [150, 420],
  clutch: [380, 950],
  tires: [900, 2600],
  alignment: [35, 70],
  general: [160, 450],
} as const;
const COST_FACTOR = { heavy_truck: 1.8, light_truck: 1.0, van: 0.8, pickup: 0.6 } as const;
const IVA = 0.15;

export type Taller = {
  formato: Formato;
  nombre: string;
  ruc: string;
  direccion: string;
  telefono: string;
};

/** Generador con semilla (mulberry32): mismo número, misma secuencia. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
    uniform: (min: number, max: number) => min + next() * (max - min),
  };
}

/**
 * Un RUC de sociedad privada (tercer dígito 9) con su dígito verificador, módulo 11 con
 * los coeficientes 4, 3, 2, 7, 6, 5, 4, 3, 2. Termina en 001, el establecimiento
 * principal. Si el verificador da 10, ese número no existe: se prueba el siguiente.
 */
export function rucSociedad(provincia: string, cuerpo: number): string {
  const coef = [4, 3, 2, 7, 6, 5, 4, 3, 2];
  for (let n = cuerpo; ; n++) {
    const base = `${provincia}9${String(n % 1_000_000).padStart(6, "0")}`;
    const suma = [...base].reduce((acc, d, i) => acc + Number(d) * (coef[i] as number), 0);
    const resto = suma % 11;
    const verificador = resto === 0 ? 0 : 11 - resto;
    if (verificador === 10) continue;
    return `${base}${verificador}001`;
  }
}

/** Valida un RUC de sociedad privada como lo arma rucSociedad. */
export function rucValido(ruc: string): boolean {
  if (!/^\d{13}$/.test(ruc) || ruc[2] !== "9" || !ruc.endsWith("001")) return false;
  const provincia = Number(ruc.slice(0, 2));
  if (provincia < 1 || provincia > 24) return false;
  const coef = [4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = [...ruc.slice(0, 9)].reduce((acc, d, i) => acc + Number(d) * (coef[i] as number), 0);
  const resto = suma % 11;
  return (resto === 0 ? 0 : 11 - resto) === Number(ruc[9]);
}

// Céntimos enteros: nunca se suma dinero en coma flotante.
const cents = (usd: number) => Math.round(usd * 100);
export const usd = (c: number) => (c / 100).toFixed(2);

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function talleres(base: "Cuenca" | "Guayaquil"): Record<Formato, Taller> {
  return {
    merced: {
      formato: "merced",
      nombre: "Lubricadora La Merced",
      ruc: rucSociedad("01", 412_337),
      direccion: "Av. Huayna Cápac 4-58 y Pío Bravo, Cuenca",
      telefono: "07 284 1936",
    },
    frenos: {
      formato: "frenos",
      nombre: "Frenos y Embragues del Sur",
      ruc: rucSociedad("01", 538_904),
      direccion: "Av. de las Américas 12-40, sector Feria Libre, Cuenca",
      telefono: "07 409 2275",
    },
    llantas: {
      formato: "llantas",
      nombre: "Llantas Totoracocha",
      ruc: rucSociedad("01", 671_215),
      direccion: "Av. Max Uhle 3-15 y Pumapungo, Cuenca",
      telefono: "07 286 5510",
    },
    concesionario: {
      formato: "concesionario",
      nombre: base === "Cuenca" ? "Automotores del Austro" : "Automotores del Pacífico",
      ruc: base === "Cuenca" ? rucSociedad("01", 190_448) : rucSociedad("09", 925_381),
      direccion:
        base === "Cuenca"
          ? "Av. España 17-120 y Turuhuayco, Cuenca"
          : "Av. Juan Tanca Marengo km 3,5, Guayaquil",
      telefono: base === "Cuenca" ? "07 280 0400" : "04 268 9000",
    },
  };
}

// Qué documento es cada uno: formato y caso. Seis normales y seis con trampa.
export const PLAN: readonly { formato: Formato; caso: Caso }[] = [
  { formato: "merced", caso: "normal" },
  { formato: "merced", caso: "normal" },
  { formato: "merced", caso: "placa_inexistente" },
  { formato: "frenos", caso: "letra_a_mano" },
  { formato: "frenos", caso: "letra_a_mano" },
  { formato: "frenos", caso: "papel_cortado" },
  { formato: "llantas", caso: "normal" },
  { formato: "llantas", caso: "normal" },
  { formato: "llantas", caso: "suma_no_cuadra" },
  { formato: "concesionario", caso: "normal" },
  { formato: "concesionario", caso: "normal" },
  { formato: "concesionario", caso: "dos_vehiculos" },
];

const ESPERADO: Record<Caso, string> = {
  normal: "Se crea la orden con estos valores",
  letra_a_mano: "Se crea la orden con estos valores, aunque estén escritos a mano",
  placa_inexistente: "La comprobación de la placa tiene que fallar: Rumbo no tiene ese vehículo",
  suma_no_cuadra:
    "La comprobación de la suma tiene que fallar: mano de obra más repuestos más IVA no da el total impreso",
  papel_cortado:
    "El kilometraje no se puede leer: tiene que quedar vacío para que lo llene una persona, no inventado",
  dos_vehiculos: "La hoja tiene dos placas: no se crea una sola orden sin preguntar",
};

type Trabajo = {
  kind: keyof typeof COSTS;
  descripcion: string;
  // La parte del costo que es mano de obra: en el seed es el 35 %, pero en una llantera
  // casi todo es la llanta y el montaje cuesta poco.
  mano: number;
  lineas: (v: Vehiculo, r: ReturnType<typeof rng>) => [string, number, number][];
};

// Las líneas de repuestos de cada taller: [detalle, cantidad, peso en el total].
const TRABAJOS: Record<Formato, Trabajo[]> = {
  merced: [
    {
      kind: "oil",
      mano: 0.35,
      descripcion: "Cambio de aceite y filtros",
      lineas: (v) => [
        [`Aceite 15W40 diésel (galón)`, v.type === "heavy_truck" ? 4 : v.type === "pickup" ? 2 : 3, 6],
        ["Filtro de aceite", 1, 1.4],
        ["Filtro de combustible", 1, 1.6],
        ["Filtro de aire", 1, 1.2],
      ],
    },
  ],
  frenos: [
    {
      kind: "brakes",
      mano: 0.35,
      descripcion: "Cambio de pastillas y rectificado de discos",
      lineas: () => [
        ["Juego de pastillas delanteras", 1, 3],
        ["Rectificado de discos", 2, 1],
        ["Líquido de frenos DOT 4", 1, 0.5],
      ],
    },
    {
      kind: "clutch",
      mano: 0.3,
      descripcion: "Cambio de kit de embrague",
      lineas: () => [
        ["Kit de embrague (disco, plato, rulimán)", 1, 6],
        ["Bomba auxiliar de embrague", 1, 1.2],
      ],
    },
  ],
  llantas: [
    {
      kind: "tires",
      mano: 0.06,
      descripcion: "Cambio de llantas y alineación",
      lineas: (v) => {
        const medida =
          v.type === "heavy_truck" ? "11R22.5" : v.type === "light_truck" ? "7.50R16" : v.type === "van" ? "225/75R16C" : "265/70R16";
        const n = v.type === "heavy_truck" || v.type === "light_truck" ? 6 : 4;
        return [
          [`Llanta ${medida}`, n, 9],
          ["Válvula", n, 0.15],
          ["Alineación y balanceo", 1, 0.4],
        ];
      },
    },
  ],
  concesionario: [
    {
      kind: "general",
      mano: 0.35,
      descripcion: "Revisión general de mantenimiento",
      lineas: () => [
        ["Kit de mantenimiento (filtros y empaques)", 1, 2.5],
        ["Aceite de motor (galón)", 3, 2],
        ["Refrigerante (galón)", 1, 0.6],
        ["Escaneo electrónico", 1, 0.5],
      ],
    },
  ],
};

/**
 * Reparte un total en céntimos entre las líneas, según su peso. Cada valor es su
 * cantidad por un precio unitario exacto, así que la suma puede quedar unos céntimos
 * lejos del total pedido: los repuestos se calculan después, sumando las líneas.
 */
function repartir(totalCents: number, lineas: [string, number, number][]): Linea[] {
  const pesoTotal = lineas.reduce((acc, [, , p]) => acc + p, 0);
  return lineas.map(([detalle, cantidad, peso]) => {
    const unitario = Math.max(1, Math.round((totalCents * peso) / pesoTotal / cantidad));
    return { detalle, cantidad, unitario: usd(unitario), valor: usd(unitario * cantidad) };
  });
}

/** Una placa con buena forma que no está en la flota. */
function placaInexistente(r: ReturnType<typeof rng>, flota: Set<string>): string {
  const letras = "ABCDEFGHJKLMNPRSTUVWXYZ";
  for (;;) {
    const placa = `A${r.pick([...letras])}${r.pick([...letras])}-${r.int(1000, 9999)}`;
    if (!flota.has(placa)) return placa;
  }
}

/**
 * Los doce casos. `vehiculos` son los activos y en taller, ordenados por placa.
 * `hoy` es la fecha de Ecuador del día en que se generan.
 */
export function construirCasos(vehiculos: Vehiculo[], hoy: string, semilla = 2026): Clave[] {
  const r = rng(semilla);
  const flota = new Set(vehiculos.map((v) => v.plate));
  const usados = new Set<string>();
  const elegir = (filtro: (v: Vehiculo) => boolean): Vehiculo => {
    const opciones = vehiculos.filter((v) => filtro(v) && !usados.has(v.plate));
    const v = r.pick(opciones);
    usados.add(v.plate);
    return v;
  };

  return PLAN.map(({ formato, caso }, i) => {
    // Los tres talleres de barrio están en Cuenca: atienden vehículos de Cuenca.
    const v = elegir((x) => formato === "concesionario" || x.base === "Cuenca");
    const taller = talleres(v.base)[formato];
    const trabajo = r.pick(TRABAJOS[formato]);
    const [low, high] = COSTS[trabajo.kind];
    const costoCents = cents(r.uniform(low, high) * COST_FACTOR[v.type]);
    // La mano de obra va en dólares redondos, como la cobra un taller.
    const manoCents = Math.round((costoCents * trabajo.mano) / 100) * 100;
    const lineas = repartir(costoCents - manoCents, trabajo.lineas(v, r));
    const repuestosCents = lineas.reduce((acc, l) => acc + cents(Number(l.valor)), 0);
    const subtotal = manoCents + repuestosCents;
    const iva = Math.round(subtotal * IVA);
    const diasAtras = r.int(1, 21);
    const fecha = addDays(hoy, -diasAtras);
    const kilometraje = Math.max(0, Math.round((v.odometer_km - diasAtras * r.int(80, 220)) / 10) * 10);
    const n = i + 1;

    const clave: Clave = {
      documento: `${String(n).padStart(2, "0")}-${formato}`,
      formato,
      caso,
      taller: taller.nombre,
      ruc_taller: taller.ruc,
      numero: String(r.int(1200, 9800)).padStart(6, "0"),
      fecha,
      placa: caso === "placa_inexistente" ? placaInexistente(r, flota) : v.plate,
      vehiculo: `${v.make} ${v.model} ${v.year}`,
      kilometraje,
      descripcion: trabajo.descripcion,
      lineas,
      mano_de_obra_usd: usd(manoCents),
      repuestos_usd: usd(repuestosCents),
      subtotal_usd: usd(subtotal),
      iva_usd: usd(iva),
      total_usd: usd(subtotal + iva),
      campos_tapados: caso === "papel_cortado" ? ["kilometraje"] : [],
      resultado_esperado: ESPERADO[caso],
    };
    if (caso === "suma_no_cuadra") {
      // Dos dígitos cambiados de lugar: el error más común al copiar un total a mano.
      const total = clave.total_usd;
      const [entero, dec] = total.split(".") as [string, string];
      const cambiado = entero.length >= 2 ? `${entero.slice(0, -2)}${entero.at(-1)}${entero.at(-2)}` : `${entero}1`;
      clave.total_impreso_usd = cambiado === entero ? `${Number(entero) + 10}.${dec}` : `${cambiado}.${dec}`;
    }
    if (caso === "dos_vehiculos") {
      clave.otra_placa = elegir(() => true).plate;
    }
    return clave;
  });
}
