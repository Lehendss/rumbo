# Documentos del ejercicio del OCR

Doce órdenes de talleres, como las fotografía un jefe de flota con el teléfono. Cada
una tiene su **clave de respuestas** (`NN-formato.json`): lo que el papel dice de
verdad y qué debería pasar al cargarla en Rumbo.

| Documento | Taller | Caso | Qué debería pasar |
|---|---|---|---|
| 01, 02 | Lubricadora La Merced | normal | Se crea la orden |
| 03 | Lubricadora La Merced | placa que no está en la flota | La comprobación de la placa falla |
| 04, 05 | Frenos y Embragues del Sur | letra a mano | Se crea la orden |
| 06 | Frenos y Embragues del Sur | papel doblado sobre el kilometraje | El kilometraje queda vacío, no inventado |
| 07, 08 | Llantas Totoracocha | normal | Se crea la orden |
| 09 | Llantas Totoracocha | el total impreso no es la suma | La comprobación de la suma falla |
| 10, 11 | Concesionario (Automotores del Austro o del Pacífico) | normal | Se crea la orden |
| 12 | Concesionario | dos placas en una hoja | No se crea una sola orden sin preguntar |

Las placas, marcas y kilometrajes salen de la base sembrada (`npm run seed`): con
otra base, hay que volver a generarlos. Los talleres, sus RUC, direcciones y
teléfonos son inventados.

## Cómo se generan

```sh
cd docs/curso/ocr
npm install
npx playwright install chromium # si las pruebas de e2e/ no lo instalaron ya
node generar.ts --sin-fotos     # HTML, PNG limpios (limpios/) y claves
node generar.ts                 # además, las fotos NN-formato.jpg (pide OPENROUTER_API_KEY)
node verificar.ts               # lee las fotos con Claude Haiku y las compara con su clave
```

Con `--hoy AAAA-MM-DD` las fechas salen de ese día y no del de hoy en Ecuador: con
la misma base y el mismo `--hoy`, salen las mismas claves. Las de este repo se
generaron con `--hoy 2026-12-04`.

## Las fotos y la verificación

1. La llave va en `OPENROUTER_API_KEY`, en el `.env` de la raíz del repo (ignorado
   por git). Nunca en un commit ni en un log; los scripts no la imprimen. Sin ella,
   `generar.ts` y `verificar.ts` paran con «Falta OPENROUTER_API_KEY» antes de
   llamar a nada.
2. Primero dos: `node generar.ts --hoy 2026-12-04 --solo 01,04`. Mira las fotos y
   `costos.md`; si el texto salió bien, sigue con las doce (sin `--solo`).
3. Si Nano Banana 2 deforma el texto, repite esos documentos con Nano Banana Pro:
   `node generar.ts --hoy 2026-12-04 --solo 03,09 --modelo pro`.
4. `node verificar.ts` lee cada foto con Claude Haiku y la compara con su clave. Si
   un campo no calza y la foto dice otra cosa que el limpio, repite la foto; si la
   foto se lee bien y el lector se equivocó, la foto sirve.

`costos.md` lleva lo que costó cada foto, y `verificacion.md`, cuántos campos leyó
bien un modelo barato sin ningún ajuste: la línea de base del ejercicio.
