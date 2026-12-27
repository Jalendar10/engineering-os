# EngineeringOS — Relational & Knowledge Graph Schema

## 1. Shared Underlying Data Model (Relational Tables)

All modules operate on a single shared relational + graph schema with `UUID`/string primary keys, `created_at`, `updated_at`, `data_origin` (`measured` | `estimated` | `allocated` | `demonstration`), and `organization_id` tenant isolation.

### Core Identity & Organization
- `organizations` (`id`, `name`, `slug`, `plan`, `settings_json`)
- `departments` (`id`, `organization_id`, `name`, `head_person_id`, `budget_monthly_usd`)
- `teams` (`id`, `department_id`, `name`, `lead_person_id`, `oncall_schedule`, `capacity_points`)
- `people` (`id`, `team_id`, `email`, `full_name`, `role_title`, `system_role`, `hashed_password`, `skills_json`, `availability_pct`, `is_active`)

### Business Logic & Requirements
- `requirements` (`id`, `project_id`, `req_code`, `title`, `req_type` [business|functional|nfr|regulatory], `priority`, `status`, `owner_id`, `acceptance_criteria_json`, `data_origin`)
- `business_rules` (`id`, `rule_code`, `name`, `description`, `business_purpose`, `business_owner_id`, `technical_owner_id`, `input_schema_json`, `output_schema_json`, `conditions_json`, `decision_table_json`, `version`, `approval_status`, `effective_date`, `execution_count`, `avg_latency_ms`, `data_origin`)

### Work Hierarchy (10 Levels)
- `work_items` (`id`, `organization_id`, `parent_id`, `level` [portfolio|product|program|project|epic|feature|story|task|subtask], `item_code`, `title`, `description`, `status`, `priority`, `assignee_type` [human|agent|hybrid], `assignee_person_id`, `assignee_agent_id`, `estimated_hours`, `actual_hours`, `budget_usd`, `due_date`, `sprint_name`)

### Architecture, Services, APIs, Databases, Code, Data Lineage
- `services` (`id`, `organization_id`, `team_id`, `name`, `service_type`, `tier`, `repository_url`, `runtime`, `status`, `slo_target_pct`, `error_budget_remaining_pct`, `monthly_cost_usd`, `data_origin`)
- `architecture_diagrams` (`id`, `organization_id`, `name`, `diagram_type` [hld|lld|c4|sequence|erd|rag|network|deployment], `mode` [designed|observed], `nodes_json`, `edges_json`, `version`, `tdrc_status`)
- `api_endpoints` (`id`, `service_id`, `protocol` [REST|GraphQL|gRPC|WebSocket|Webhook|MCP], `method`, `path`, `version`, `auth_method`, `business_purpose`, `request_schema_json`, `response_schema_json`, `rps`, `p50_ms`, `p95_ms`, `p99_ms`, `error_rate_pct`, `cost_per_req_usd`, `data_origin`)
- `database_assets` (`id`, `service_id`, `engine`, `host`, `database_name`, `schema_name`, `table_name`, `columns_json`, `ownership_team_id`, `classification` [public|internal|confidential|pii|pci], `p95_query_ms`, `connection_pool_pct`, `lock_waits`, `monthly_cost_usd`, `data_origin`)
- `data_pipelines` (`id`, `organization_id`, `name`, `orchestrator` [Airflow|Kafka|Spark|dbt|RAG], `source_assets_json`, `target_assets_json`, `column_lineage_json`, `freshness_minutes`, `completeness_pct`, `quality_score`, `status`, `last_run_at`, `data_origin`)
- `repositories` (`id`, `service_id`, `provider`, `full_name`, `default_branch`, `test_coverage_pct`, `tech_debt_hours`, `open_prs`, `last_commit_at`)

### AI Agent Factory & LLM Observability
- `ai_agents` (`id`, `organization_id`, `agent_code`, `name`, `role`, `description`, `model_provider`, `model_name`, `system_prompt`, `prompt_version`, `tools_json`, `mcp_servers_json`, `permissions_json`, `monthly_budget_usd`, `timeout_sec`, `retry_policy`, `requires_hitl`, `eval_score`, `failure_rate_pct`, `status`)
- `ai_executions` (`id`, `organization_id`, `agent_id`, `session_id`, `trace_id`, `model_provider`, `model_name`, `prompt_version`, `input_tokens`, `output_tokens`, `cached_tokens`, `reasoning_tokens`, `ttft_ms`, `total_latency_ms`, `tokens_per_sec`, `input_cost_usd`, `output_cost_usd`, `total_cost_usd`, `status`, `guardrail_decision`, `human_approval_status`, `eval_score`, `steps_json`, `metric_origin` [measured|estimated|demonstration], `created_at`)

### Observability, Deployments, Testing, Incidents, Infra, FinOps, Governance, Docs
- `telemetry_histograms` (`id`, `service_id`, `endpoint_id`, `window_label`, `bucket_counts_json`, `sample_count`, `sampling_coverage_pct`, `computed_p50_ms`, `computed_p95_ms`, `computed_p99_ms`, `recorded_at`, `data_origin`)
- `trace_spans` (`id`, `trace_id`, `parent_span_id`, `service_id`, `operation_name`, `span_kind`, `start_offset_ms`, `duration_ms`, `status_code`, `attributes_json`, `recorded_at`)
- `deployments` (`id`, `service_id`, `version`, `environment`, `strategy` [canary|blue-green|rolling], `status`, `commit_sha`, `deployed_by`, `change_lead_time_hrs`, `p95_before_ms`, `p95_after_ms`, `error_rate_before`, `error_rate_after`, `deployed_at`)
- `test_cases` (`id`, `requirement_id`, `service_id`, `test_code`, `title`, `test_type`, `status` [passed|failed|skipped], `coverage_pct`, `last_run_at`)
- `incidents` (`id`, `service_id`, `incident_code`, `title`, `severity` [sev1|sev2|sev3|sev4], `status` [open|mitigated|resolved], `commander_id`, `sli_impact`, `probable_correlations_json`, `timeline_json`, `created_at`, `resolved_at`)
- `infra_resources` (`id`, `service_id`, `provider` [AWS|GCP|Azure|Kubernetes|OnPrem], `resource_type`, `name`, `region`, `cpu_pct`, `ram_pct`, `gpu_pct`, `monthly_cost_usd`, `status`)
- `cost_records` (`id`, `organization_id`, `dimension_type` [service|agent|database|infra|project], `dimension_id`, `dimension_name`, `category` [cloud|ai_tokens|gpu|storage|network], `amount_usd`, `cost_basis` [measured|allocated|estimated], `period_month`)
- `governance_controls` (`id`, `framework` [SOC2|ISO27001|NIST_AI_RMF|GDPR|HIPAA|PCI_DSS|OWASP_AI], `control_code`, `title`, `owner_id`, `evidence_count`, `review_status` [verified|pending_evidence|failed], `last_reviewed_at`)
- `documents` (`id`, `organization_id`, `doc_type` [architecture|adr|runbook|sop|meeting_notes|business], `title`, `content_md`, `linked_entity_type`, `linked_entity_id`, `owner_id`, `version`, `is_stale`, `updated_at`)
- `integrations` (`id`, `organization_id`, `provider`, `category`, `status` [connected|disconnected|error], `read_only`, `last_sync_at`, `discovered_entities_count`, `config_summary_json`)
- `audit_logs` (`id`, `organization_id`, `actor_id`, `actor_email`, `action`, `entity_type`, `entity_id`, `details_json`, `created_at`)

---

## 2. Unified Engineering Knowledge Graph Schema

### Node Table (`kg_nodes`)
Stores unified indexable representations of all 34 entity types:
`Organization`, `Department`, `Team`, `Person`, `Project`, `Product`, `Requirement`, `BusinessRule`, `Workflow`, `ArchitectureComponent`, `Service`, `API`, `Repository`, `SourceFile`, `Function`, `Database`, `Schema`, `Table`, `Column`, `DataPipeline`, `Dataset`, `AIModel`, `AIAgent`, `Prompt`, `MCPServer`, `Tool`, `Task`, `TestCase`, `Deployment`, `InfrastructureResource`, `Incident`, `Trace`, `Metric`, `CostRecord`, `Document`, `Approval`.

Columns: `id`, `entity_type`, `entity_id`, `name`, `summary`, `metadata_json`, `owner_team_id`, `created_at`.

### Edge Table (`kg_edges`)
Supports all 23 relationship types:
`OWNS`, `MANAGES`, `IMPLEMENTS`, `DEPENDS_ON`, `CALLS`, `READS_FROM`, `WRITES_TO`, `TRANSFORMS`, `EXECUTES`, `VALIDATES`, `DEPLOYED_TO`, `MONITORS`, `ASSIGNED_TO`, `APPROVED_BY`, `AFFECTS`, `GENERATES`, `USES_MODEL`, `INVOKES_TOOL`, `BELONGS_TO`, `DOCUMENTED_BY`, `REPLACED_BY`, `DERIVED_FROM`.

Every edge carries full provenance:
- `source` (system or user that created it)
- `discovery_method` (`manual_verified` | `auto_discovered` | `runtime_observed` | `ai_inferred`)
- `confidence` (`0.0` to `1.0`)
- `created_at`
- `last_verified_at`
- `valid_from` / `valid_to`
- `version`
- `evidence_json`
