// Falla si alguien usa colores sueltos de Tailwind (bg-slate-100, text-teal-700…) en vez de los
// tokens de Kumo (bg-kumo-base, text-kumo-subtle…). Los tokens mantienen la app uniforme y hacen
// que el modo oscuro funcione solo.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white'
const RAW_COLOR = new RegExp(
  `\\b(?:[a-z-]+:)*(?:bg|text|border|ring|divide|outline|fill|stroke|from|via|to|shadow|accent|caret|decoration)-(?:${PALETTE})(?:-\\d+)?\\b`,
  'g',
)

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (/\.(tsx?|css)$/.test(entry.name)) yield path
  }
}

const src = join(import.meta.dirname, '..', 'src')
let problems = 0
for (const file of files(src)) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const [match] of line.matchAll(RAW_COLOR)) {
        console.error(`${file}:${i + 1}: «${match}» es un color suelto; usa un token de Kumo (p. ej. text-kumo-subtle).`)
        problems++
      }
    })
}
if (problems > 0) process.exit(1)
