// Las dos llamadas a OpenRouter: fotografiar un documento (API de imágenes) y leer
// una foto (chat con una imagen). La llave sale de OPENROUTER_API_KEY, del entorno o
// del .env de la raíz del repo. Nunca se imprime.

import path from "node:path";

const API = "https://openrouter.ai/api/v1";
const REPO = path.resolve(import.meta.dirname, "../../..");

export const MODELOS_FOTO = {
  flash: "google/gemini-3.1-flash-image", // Nano Banana 2
  pro: "google/gemini-3-pro-image", // Nano Banana Pro
} as const;
export const MODELO_LECTOR = "anthropic/claude-haiku-5.5";

function llave(): string {
  if (!process.env.OPENROUTER_API_KEY) {
    try {
      process.loadEnvFile(path.join(REPO, ".env"));
    } catch {
      // Sin .env: queda el error de abajo.
    }
  }
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("Falta OPENROUTER_API_KEY: ponla en el .env de la raíz del repo");
  return key;
}

async function post(ruta: string, cuerpo: unknown): Promise<any> {
  const respuesta = await fetch(`${API}${ruta}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${llave()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const texto = await respuesta.text();
  if (!respuesta.ok) throw new Error(`OpenRouter respondió ${respuesta.status}: ${texto.slice(0, 500)}`);
  return JSON.parse(texto);
}

export const dataUrl = (bytes: Buffer, tipo: string) => `data:${tipo};base64,${bytes.toString("base64")}`;

/**
 * La foto de un documento limpio, con POST /api/v1/images y la imagen limpia como
 * referencia (`input_references`). Devuelve los bytes, su tipo y lo que costó.
 */
export async function fotografiar(
  modelo: string,
  instruccion: string,
  limpio: Buffer,
): Promise<{ bytes: Buffer; tipo: string; costo: number }> {
  const r = await post("/images", {
    model: modelo,
    prompt: instruccion,
    input_references: [{ type: "image_url", image_url: { url: dataUrl(limpio, "image/png") } }],
    aspect_ratio: "3:4",
    resolution: "2K",
    response_format: "b64_json",
  });
  const imagen = r.data?.[0];
  if (!imagen?.b64_json) throw new Error(`El modelo no devolvió una imagen: ${JSON.stringify(r).slice(0, 300)}`);
  return { bytes: Buffer.from(imagen.b64_json, "base64"), tipo: imagen.media_type ?? "image/png", costo: r.usage?.cost ?? 0 };
}

/** Lo que el lector tiene que sacar de la foto: los campos de la clave que se comparan. */
export const ESQUEMA_LECTURA = {
  type: "object",
  additionalProperties: false,
  required: ["taller", "fecha", "placa", "kilometraje", "mano_de_obra_usd", "repuestos_usd", "total_usd"],
  properties: {
    taller: { type: "string", description: "Nombre del taller que emite el documento" },
    fecha: { type: "string", description: "Fecha del documento, como YYYY-MM-DD" },
    placa: { type: "string", description: "Placa del vehículo, como ABC-1234" },
    kilometraje: { type: ["integer", "null"], description: "Kilometraje; null si no se puede leer" },
    mano_de_obra_usd: { type: "string", description: "Mano de obra en dólares, con dos decimales" },
    repuestos_usd: { type: "string", description: "Repuestos en dólares, con dos decimales" },
    total_usd: { type: "string", description: "Total impreso en el documento, con dos decimales" },
  },
} as const;

/** Lee una foto con un modelo con visión y devuelve los campos de ESQUEMA_LECTURA. */
export async function leer(foto: Buffer, tipo: string): Promise<{ campos: Record<string, unknown>; costo: number }> {
  const r = await post("/chat/completions", {
    model: MODELO_LECTOR,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              "Esta es la foto de una orden de un taller mecánico de Ecuador. Lee lo que dice el papel, " +
              "sin corregir ni calcular nada. Si un campo no se puede leer, usa null.",
          },
          { type: "image_url", image_url: { url: dataUrl(foto, tipo) } },
        ],
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: "lectura", strict: true, schema: ESQUEMA_LECTURA } },
  });
  const contenido = r.choices?.[0]?.message?.content;
  return { campos: JSON.parse(contenido), costo: r.usage?.cost ?? 0 };
}
