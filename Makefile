API_PORT ?= 8000
WEB_PORT ?= 5173
SPEED ?= 1
export RUMBO_API_PORT = $(API_PORT)
export RUMBO_WEB_PORT = $(WEB_PORT)

.PHONY: setup api web dev test lint seed simulate build start deploy

setup:
	cd backend && uv sync && uv run alembic upgrade head && uv run python -m app.seed
	cd frontend && npm install

api:
	cd backend && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port $(API_PORT)

web:
	cd frontend && npm run dev

dev:
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) --no-print-directory api & \
	$(MAKE) --no-print-directory web & \
	wait

test:
	cd backend && uv run pytest
	cd frontend && npm test

lint:
	cd backend && uv run ruff check .
	cd frontend && npm run lint

seed:
	cd backend && uv run python -m app.seed

# El GPS de los camiones, simulado, contra la API local. SPEED=30 acelera el tiempo.
simulate:
	cd backend && uv run python -m app.simulator --speed $(SPEED) --url http://127.0.0.1:$(API_PORT)

build:
	cd frontend && npm run build

# Un solo proceso: la API sirve también el frontend compilado (make build antes).
start:
	cd backend && uv run uvicorn app.main:app --host 127.0.0.1 --port $(API_PORT)

# Al servidor (167.233.243.251): https://rumbo.167-233-243-251.sslip.io
deploy:
	deploy/deploy.sh
