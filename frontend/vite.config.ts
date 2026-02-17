import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Cada copia del repo se sirve en <carpeta>.localhost: las cookies de sesión van
// por host, así que dos apps en "localhost" a secas se pisarían la sesión.
const devHost = `${path.basename(path.resolve(import.meta.dirname, '..'))}.localhost`
const webPort = Number(process.env.RUMBO_WEB_PORT ?? 5173)
const apiPort = Number(process.env.RUMBO_API_PORT ?? 8000)

function redirectBareLocalhost(): Plugin {
  return {
    name: 'redirect-bare-localhost',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const host = (req.headers.host ?? '').split(':')[0]
        if (host === 'localhost' || host === '127.0.0.1') {
          res.statusCode = 302
          res.setHeader('Location', `http://${devHost}:${webPort}${req.url ?? '/'}`)
          res.end()
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), redirectBareLocalhost()],
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    allowedHosts: ['.localhost'],
    proxy: {
      // changeOrigin: false conserva el Host (<carpeta>.localhost): la API redirige
      // localhost a secas, y la cookie de sesión queda en el host correcto.
      '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
  },
})
