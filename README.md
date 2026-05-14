# Rumbo

Gestión de flota de **Transportes Rumbo Austral**: vehículos, mantenimiento y
conductores de nuestras sedes de Cuenca y Guayaquil.

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2, SQLite.
- **Frontend:** React, TypeScript, Vite, Tailwind CSS.

## Requisitos

- [uv](https://docs.astral.sh/uv/) (instala Python 3.12 si hace falta)
- Node.js 20 o superior

## Puesta en marcha

```sh
make setup   # instala dependencias
make dev     # levanta API y frontend
```

Abre <http://rumbo.localhost:5173> e ingresa con uno de los usuarios demo; la
contraseña de todos es `rumbo2026`:

| Usuario | Correo | Rol |
|---|---|---|
| Gabriela Peña | `admin@rumbo.ec` | Administrador |
| Jorge Calle | `flota@rumbo.ec` | Jefe de flota |
| Luis Quezada | `taller@rumbo.ec` | Mecánico |

`make seed` vuelve a cargar los datos de prueba desde cero.

Si clonaste el repo en otra carpeta, el host es `<carpeta>.localhost`.

Sin `make` (por ejemplo, en Windows):

```sh
cd backend
uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload --port 8000

# en otra terminal
cd frontend
npm install
npm run dev
```

## Tests

```sh
make test
```

## Despliegue

En producción corre un solo proceso: FastAPI sirve la API y el frontend compilado.

```sh
make build   # compila el frontend en frontend/dist
make start   # http://rumbo.localhost:8000
```
