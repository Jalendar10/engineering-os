# EngineeringOS — Unified Engineering Intelligence Platform

**EngineeringOS** is an enterprise engineering operating system connecting business intent, architecture, engineering work, AI agents, source code, data lineage, infrastructure, distributed tracing, incidents, governance, and FinOps in one unified platform backed by a **Unified Engineering Knowledge Graph**.

## Quick Start (Local Development)

### 1. Backend (FastAPI)
```bash
cd backend
uv venv && source .venv/bin/activate
uv pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
API Docs: `http://localhost:8000/docs`

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Web App: `http://localhost:3000`

### 3. Docker Compose (Self-Hosted)
```bash
docker compose up --build
```

## Demo Credentials (Local Development Only)
- **Admin / Principal Architect**: `admin@engineeringos.dev` / `EngineeringOS!2026`
- **Engineering Manager**: `manager@engineeringos.dev` / `EngineeringOS!2026`
- **Viewer (Read-Only)**: `viewer@engineeringos.dev` / `EngineeringOS!2026`

*(All seeded demonstration metrics and entities are explicitly tagged `data_origin: "demonstration"`.)*

## Documentation
- [Architecture & PRD](docs/ARCHITECTURE.md)
- [Database & Knowledge Graph Schema](docs/DATA_AND_GRAPH_SCHEMA.md)
- [ADR-001: Modular Monolith & Local Dev](docs/adr/ADR-001-modular-monolith-and-local-dev.md)
- [Implementation Progress](docs/PROGRESS.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
