# Los modelos de IA del curso

Escanea el QR de tu tarjeta. La página te muestra tres líneas **una sola vez**:
pégalas en `server/.env` (no lo subas a GitHub).

```sh
RUMBO_LLM_BASE_URL=https://cipem-gateway.46-224-198-220.sslip.io/v1
RUMBO_LLM_API_KEY=cipem-XXXX-XXXX-XXXX-XXXX
RUMBO_LLM_MODEL=claude-haiku-5-5
```

| Ruta | Formato | `model` |
|---|---|---|
| `POST /v1/messages` | Anthropic | Claude Haiku 5.5, siempre |
| `POST /v1/chat/completions` | OpenAI | `claude-haiku-5-5`, `mistral-small-latest` o `deepseek-chat` |
| `POST /v1/ocr` | Mistral | Mistral OCR, siempre |

El token va en `Authorization: Bearer <token>` o en `x-api-key`. Tienes $1 hasta
hoy a las 18:00; `max_tokens` llega a 8.192; imágenes y PDF van en base64 dentro
de la solicitud (20 MB como mucho). `stream: true` funciona en las dos rutas de chat.

## Desde Node

```ts
import fs from "node:fs";
process.loadEnvFile("server/.env");

async function llamar(ruta: string, cuerpo: unknown): Promise<any> {
  const r = await fetch(process.env.RUMBO_LLM_BASE_URL + ruta, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RUMBO_LLM_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(`${r.status}: ${json.error?.message}`);
  return json;
}
```

**Leer una orden con Claude** (`/messages`). Para el ejercicio del OCR, empieza por
aquí: le pasas la foto y le pides justo lo que necesitas.

```ts
const foto = fs.readFileSync("docs/curso/ocr/limpios/01-merced.png").toString("base64");
const r = await llamar("/messages", {
  max_tokens: 500,
  messages: [{
    role: "user",
    content: [
      { type: "image", source: { type: "base64", media_type: "image/png", data: foto } },
      { type: "text", text: "¿Qué placa y qué kilometraje dice esta orden?" },
    ],
  }],
});
console.log(r.content[0].text);
```

**Claude, Mistral o DeepSeek** (`/chat/completions`): solo cambia `model`.

```ts
const r = await llamar("/chat/completions", {
  model: "deepseek-chat",
  messages: [{ role: "user", content: "¿Qué es una orden de trabajo?" }],
});
console.log(r.choices[0].message.content);
```

**Mistral OCR** (`/ocr`): un OCR convierte la imagen de un documento en su texto,
sin entender qué dice. Para sacar la placa o el kilometraje necesitarías otra
llamada a un modelo sobre ese texto, y Claude ya lo hace en una sola mirando la foto.

Con un SDK, usa las mismas variables. El de OpenAI toma la URL tal cual; al de
Anthropic quítale el `/v1` final.

## Si falla

El mensaje de error viene en español y dice qué hacer: token mal copiado (401),
saldo agotado (402), modelo que no existe (400), más de 3 solicitudes a la vez
(429). Para lo demás, el instructor.
