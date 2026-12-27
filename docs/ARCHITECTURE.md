# EngineeringOS — Unified Engineering Intelligence Platform Architecture

## 1. Product Requirements Document (PRD)

### 1.1 Vision & Objective
**EngineeringOS** is a unified, production-grade enterprise engineering intelligence platform that serves as the single source of truth for business requirements, technical architecture, engineering work, AI agent operations, people, data flows, deployments, runtime observability, security governance, and FinOps.

Every entity is connected in a **Unified Engineering Knowledge Graph**, searchable via global search and command palette, version-controlled, auditable, and traceable from business intent to production telemetry.

### 1.2 Target Personas
- **Executive / VP Engineering**: Organization health, delivery velocity, SLA/SLO compliance, cloud & AI expenditure, business risk.
- **Enterprise / Solution Architect**: HLD/LLD, C4/sequence/ER/RAG diagrams, designed vs. observed architecture drift, ADRs, TDRC reviews.
- **Engineering Manager / Product Manager**: Hierarchy (`Org -> Portfolio -> Product -> Program -> Project -> Epic -> Feature -> Story -> Task -> Subtask`), capacity, skills, knowledge concentration risk, delivery forecasting.
- **Software / Data / AI Engineer**: Service catalog, API contracts, database reverse-dependency explorer, column-level data lineage, source code knowledge graph, AI agent builder & prompt versioning.
- **SRE / DevOps / Security**: OpenTelemetry waterfall traces, mergeable-histogram P50/P95/P99 latency, DORA metrics, incident correlation (explicitly distinguishing correlation from root cause), compliance evidence mapping, FinOps cost attribution.

---

## 2. Functional Requirements (Summary by Module)

| # | Module | Core Capabilities |
|---|--------|-------------------|
| 01 | **Command Center** | Org/dept/team/project/service drill-down, KPIs with data source/formula/timestamp/evidence, human vs. AI task distribution, incidents, FinOps summary. |
| 02 | **Business Logic Registry** | Requirements (business, functional, NFR, regulatory), business rules, decision tables, rule simulation, what-if analysis, conflict & duplicate detection, production impact analysis. |
| 03 | **Architecture Studio** | Interactive drag-and-drop canvas (Users, Services, DBs, AI Models, Agents, MCP, Vector DBs, K8s), clickable specs, Designed vs. Observed drift detection, ADRs, TDRC workflow. |
| 04 | **Project & Product Mgmt** | 10-level work hierarchy, Kanban/Scrum boards, sprint planning, roadmaps, human/AI/hybrid task assignment, requirement-to-deployment traceability. |
| 05 | **People & Teams** | Org chart, skills matrix, capacity & workload, service/code ownership, on-call schedules, knowledge concentration risk (no invasive surveillance or LOC/hours ranking). |
| 06 | **AI Agent Factory** | 18+ specialized agent roles, prompt versioning, MCP/tool permissions, budgets, timeouts, HITL approvals, single/multi-agent orchestration, checkpointing, structured decision summaries (no private CoT exposure). |
| 07 | **AI & LLM Observability** | Token usage (input/output/cached/reasoning), TTFT, TPS, latency percentiles, cost per request/task, guardrail decisions, interactive 10-step trace viewer, measured vs. estimated vs. eval labels. |
| 08 | **API Management** | REST/GraphQL/gRPC/WS/Webhook/MCP discovery, OpenAPI contracts, breaking change detection, P50/P95/P99, error/timeout rates, business rule & DB linkage. |
| 09 | **Database Intelligence** | Multi-engine metadata discovery, query P50/P95/P99, slow queries, lock/deadlock/pool metrics, **Reverse Dependency Explorer** (column -> rules, APIs, apps, pipelines, agents). |
| 10 | **Data Flow & Lineage** | End-to-end & column-level lineage (Airflow, Kafka, Spark, dbt, RAG/Vector pipelines), freshness, completeness, quality scores, design-time vs. runtime flow. |
| 11 | **Development Intelligence** | Git repos, PRs, code reviews, coverage, tech debt, source code knowledge graph mapping Requirement -> Rule -> Story -> Function -> API -> DB -> Test -> Deploy. |
| 12 | **Infrastructure & Cloud** | Multi-cloud/K8s/Docker/GPU monitoring, topology, resource ownership, cost attribution. |
| 13 | **Distributed Tracing** | OpenTelemetry ingestion, waterfall traces, critical path, mergeable latency histograms (never averaging P95/P99), configurable time windows, sample coverage & freshness. |
| 14 | **CI/CD & Releases** | Build pipelines, quality gates, canary/blue-green/rollbacks, DORA metrics, pre/post-deploy regression detection. |
| 15 | **Testing & Quality** | Unit/integration/API/UI/perf/AI-eval tests, Requirements Traceability Matrix (RTM), defect tracking. |
| 16 | **Incidents & Reliability** | Incidents, SLIs/SLOs/SLAs, error budgets, on-call, automated correlation of deploys/rules/DB/AI changes (labeled as probable correlation, not confirmed root cause). |
| 17 | **Security & Governance** | RBAC/ABAC, OIDC, audit logs, policy-as-code, AI guardrails, SOC 2 / ISO 27001 / NIST AI RMF / GDPR / HIPAA / PCI DSS evidence-backed mappings. |
| 18 | **FinOps** | Cloud + AI expenditure, budgets, anomalies, cost per transaction/workflow/successful agent task, measured vs. allocated vs. estimated separation. |
| 19 | **Knowledge & Docs** | Markdown/rich docs, ADRs, runbooks, meeting notes, auto-linked to services/rules, staleness detection. |
| 20 | **Enterprise AI Copilot** | Permission-aware assistant answering cross-module queries with entity links, timestamps, and supporting evidence. |

---

## 3. Non-Functional Requirements
- **Traceability & Auditability**: Every mutation writes an immutable `AuditLog` entry with actor, role, timestamp, entity ID, and diff summary.
- **Data Integrity**: Clear distinction between `measured`, `estimated`, `allocated`, and `demonstration` data origins. Percentiles computed from mergeable bucketed histograms (`HdrHistogram`/t-digest style buckets), never averaged across instances.
- **Security**: JWT/OIDC authentication, RBAC (`admin`, `architect`, `engineer`, `product_manager`, `sre`, `security_auditor`, `viewer`), least-privilege agent tool permissions, no hardcoded secrets, read-only metadata discovery by default.
- **Performance & Modularity**: Modular monolith backend (FastAPI) with async/sync SQLAlchemy, indexed knowledge graph tables, and lightweight local dev (SQLite) + production PostgreSQL/Redis/OTel Collector via Docker Compose.

---

## 4. High-Level & Low-Level System Architecture

```
+-------------------------------------------------------------------+
|                    Frontend (Next.js + React + TS)                |
|  Command Palette | 22 Modules | Entity Detail Drawer | AI Copilot |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST / SSE
+---------------------------------v---------------------------------+
|                   Backend API (FastAPI Modular Monolith)          |
|  Auth/RBAC | Graph Engine | Rule Simulator | Agent Orchestrator   |
|  OTel Ingest | Mergeable Percentile Engine | Discovery | Copilot  |
+----------------+--------------------------------+-----------------+
                 |                                |
+----------------v----------------+  +------------v-----------------+
|   Relational & Vector Store     |  |  Telemetry & Audit Store     |
|  PostgreSQL (or SQLite local)   |  |  Spans, Metrics, Histograms  |
|  Entities, Graph Edges, Rules   |  |  AI Traces, Audit Logs       |
+---------------------------------+  +------------------------------+
```

---

## 5. Event Schemas (OpenTelemetry & Domain Events)
- **`otlp.span.ingested`**: `{ trace_id, span_id, parent_span_id, service_id, operation, span_kind, duration_ms, status_code, attributes, timestamp }`
- **`ai.execution.completed`**: `{ execution_id, trace_id, agent_id, model_name, prompt_version, input_tokens, output_tokens, cached_tokens, ttft_ms, total_ms, cost_usd, guardrail_status, eval_score }`
- **`rule.simulated` / `rule.updated`**: `{ rule_id, version, actor_id, affected_services[], affected_apis[], diff }`
- **`incident.correlated`**: `{ incident_id, service_id, candidate_deployments[], candidate_rule_changes[], confidence, disclaimer: "correlation_not_root_cause" }`

---

## 6. Complete Screen Inventory
All 22 primary navigation routes + global overlays:
1. `/` (Command Center)
2. `/business` (Business Logic Registry, Decision Tables, Rule Simulator & Impact)
3. `/projects` (10-Level Hierarchy, Kanban, Sprint & Human/AI Assignment)
4. `/architecture` (Interactive Architecture Studio, Designed vs. Observed Drift, ADRs)
5. `/services` (Service Catalog & Ownership)
6. `/development` (Repos, PRs, Source Code Knowledge Graph)
7. `/agents` (AI Agent Factory, Roles, Prompts, Orchestration, HITL)
8. `/ai-observability` (LLM Metrics, 10-Step Trace Viewer, Token/Cost Analytics)
9. `/apis` (API Catalog, OpenAPI Explorer, P50/P95/P99, Breaking Changes)
10. `/databases` (DB Intelligence, Query Metrics, Reverse Dependency Explorer)
11. `/lineage` (End-to-End & Column-Level Data Lineage)
12. `/infrastructure` (Cloud/K8s/GPU Topology & Resource Utilization)
13. `/observability` (Distributed Tracing Waterfall, Mergeable Percentiles)
14. `/testing` (Requirements Traceability Matrix & Test Suites)
15. `/deployments` (CI/CD Pipelines, DORA Metrics, Pre/Post Regression)
16. `/incidents` (Incidents, SLOs/Error Budgets, Correlation Engine)
17. `/people` (Org Chart, Capacity, Skills Matrix, Knowledge Risk)
18. `/governance` (RBAC, Compliance Evidence, AI Guardrails, Audit Logs)
19. `/finops` (Cloud & AI Expenditure, Unit Economics, Anomalies)
20. `/knowledge` (Docs, Runbooks, ADRs, Staleness Detection)
21. `/integrations` (Connectors & Automatic Discovery Engine)
22. `/settings` (Workspace, Auth, Theme, Data Origin Controls)
- **Global Overlays**: `Command Palette (Cmd+K)`, `Global Search`, `Entity Detail Workspace (13 tabs)`, `Persistent AI Copilot Panel`.
