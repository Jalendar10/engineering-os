# ADR-001: Modular Monolith & Dual-Mode Persistence (SQLite Local / PostgreSQL Production)

## Status
Accepted

## Context
EngineeringOS spans 20+ enterprise modules (Business Logic, Architecture, Projects, People, AI Agents, Observability, Databases, Data Lineage, FinOps, Governance, Copilot) that must operate on a **shared underlying data model** and **Unified Engineering Knowledge Graph**. At the same time, local development must work out-of-the-box without requiring every external infrastructure dependency (Neo4j, ClickHouse, Kafka, Keycloak) to be running simultaneously.

## Decision
1. **Modular Monolith Backend (FastAPI)**: Organize domain logic into cohesive modules sharing one SQLAlchemy ORM and Knowledge Graph engine, exposing versioned REST (`/api/v1`) and OTLP-compatible ingestion endpoints.
2. **Dual-Mode Database Support**: Use SQLAlchemy 2.0 + Alembic migrations so local development runs zero-config on SQLite (`engineering_os.db`), while production/Docker Compose runs on PostgreSQL 16 + Redis.
3. **Mergeable Latency Histograms**: Store bucketed latency distributions (`telemetry_histograms`) and compute P50/P75/P90/P95/P99/P99.9 from merged bucket counts—never averaging pre-computed percentiles across instances.
4. **Explicit Data Origin Tagging**: Every metric, cost, and graph edge records its origin (`measured`, `estimated`, `allocated`, `demonstration`) and discovery method (`manual_verified`, `auto_discovered`, `runtime_observed`, `ai_inferred`).

## Consequences
- Fast, deterministic local startup and CI testing.
- Clean upgrade path to distributed telemetry collectors (Go/OTel) and dedicated Neo4j/ClickHouse stores when scale requires.
