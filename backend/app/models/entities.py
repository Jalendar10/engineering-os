import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def new_id() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    plan: Mapped[str] = mapped_column(String(50), default="enterprise")
    settings_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    head_person_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    budget_monthly_usd: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    department_id: Mapped[str] = mapped_column(ForeignKey("departments.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    lead_person_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    oncall_schedule: Mapped[str] = mapped_column(String(200), default="primary-rotation")
    capacity_points: Mapped[int] = mapped_column(Integer, default=40)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Person(Base):
    __tablename__ = "people"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    team_id: Mapped[str | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    role_title: Mapped[str] = mapped_column(String(150), default="Software Engineer")
    system_role: Mapped[str] = mapped_column(String(50), default="engineer")
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    skills_json: Mapped[list] = mapped_column(JSON, default=list)
    availability_pct: Mapped[float] = mapped_column(Float, default=100.0)
    workload_pct: Mapped[float] = mapped_column(Float, default=75.0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class WorkItem(Base):
    __tablename__ = "work_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    parent_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    level: Mapped[str] = mapped_column(String(40), nullable=False)  # portfolio..subtask
    item_code: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(50), default="in_progress")
    priority: Mapped[str] = mapped_column(String(30), default="high")
    assignee_type: Mapped[str] = mapped_column(String(20), default="human")  # human | agent | hybrid
    assignee_person_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    assignee_agent_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    service_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    requirement_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    sprint_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    estimated_hours: Mapped[float] = mapped_column(Float, default=8.0)
    actual_hours: Mapped[float] = mapped_column(Float, default=0.0)
    budget_usd: Mapped[float] = mapped_column(Float, default=0.0)
    due_date: Mapped[str | None] = mapped_column(String(40), nullable=True)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Requirement(Base):
    __tablename__ = "requirements"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    project_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    req_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    req_type: Mapped[str] = mapped_column(String(40), default="business")  # business|functional|nfr|regulatory
    priority: Mapped[str] = mapped_column(String(30), default="high")
    status: Mapped[str] = mapped_column(String(40), default="approved")
    owner_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    acceptance_criteria_json: Mapped[list] = mapped_column(JSON, default=list)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class BusinessRule(Base):
    __tablename__ = "business_rules"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    rule_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(250), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    business_purpose: Mapped[str] = mapped_column(Text, default="")
    business_owner_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    technical_owner_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    input_params_json: Mapped[list] = mapped_column(JSON, default=list)
    output_params_json: Mapped[list] = mapped_column(JSON, default=list)
    conditions_json: Mapped[list] = mapped_column(JSON, default=list)
    decision_table_json: Mapped[list] = mapped_column(JSON, default=list)
    expression: Mapped[str] = mapped_column(Text, default="")
    version: Mapped[str] = mapped_column(String(30), default="1.0.0")
    approval_status: Mapped[str] = mapped_column(String(40), default="approved")
    effective_date: Mapped[str] = mapped_column(String(40), default="2026-01-01")
    execution_count: Mapped[int] = mapped_column(Integer, default=0)
    avg_latency_ms: Mapped[float] = mapped_column(Float, default=1.2)
    change_history_json: Mapped[list] = mapped_column(JSON, default=list)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Service(Base):
    __tablename__ = "services"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    team_id: Mapped[str | None] = mapped_column(ForeignKey("teams.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    service_type: Mapped[str] = mapped_column(String(60), default="microservice")
    tier: Mapped[str] = mapped_column(String(30), default="tier-1")
    repository_url: Mapped[str] = mapped_column(String(500), default="")
    runtime: Mapped[str] = mapped_column(String(80), default="Python 3.12 / FastAPI")
    status: Mapped[str] = mapped_column(String(40), default="healthy")
    slo_target_pct: Mapped[float] = mapped_column(Float, default=99.9)
    slo_current_pct: Mapped[float] = mapped_column(Float, default=99.95)
    error_budget_remaining_pct: Mapped[float] = mapped_column(Float, default=82.5)
    monthly_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    security_classification: Mapped[str] = mapped_column(String(40), default="confidential")
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ArchitectureDiagram(Base):
    __tablename__ = "architecture_diagrams"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    diagram_type: Mapped[str] = mapped_column(String(50), default="hld")
    mode: Mapped[str] = mapped_column(String(30), default="designed")  # designed | observed
    nodes_json: Mapped[list] = mapped_column(JSON, default=list)
    edges_json: Mapped[list] = mapped_column(JSON, default=list)
    version: Mapped[str] = mapped_column(String(30), default="1.0")
    tdrc_status: Mapped[str] = mapped_column(String(40), default="approved")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class APIEndpoint(Base):
    __tablename__ = "api_endpoints"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    protocol: Mapped[str] = mapped_column(String(30), default="REST")
    method: Mapped[str] = mapped_column(String(20), default="POST")
    path: Mapped[str] = mapped_column(String(300), nullable=False)
    version: Mapped[str] = mapped_column(String(30), default="v1")
    auth_method: Mapped[str] = mapped_column(String(60), default="OAuth2 / JWT")
    business_purpose: Mapped[str] = mapped_column(Text, default="")
    request_schema_json: Mapped[dict] = mapped_column(JSON, default=dict)
    response_schema_json: Mapped[dict] = mapped_column(JSON, default=dict)
    rps: Mapped[float] = mapped_column(Float, default=0.0)
    p50_ms: Mapped[float] = mapped_column(Float, default=0.0)
    p95_ms: Mapped[float] = mapped_column(Float, default=0.0)
    p99_ms: Mapped[float] = mapped_column(Float, default=0.0)
    error_rate_pct: Mapped[float] = mapped_column(Float, default=0.0)
    timeout_rate_pct: Mapped[float] = mapped_column(Float, default=0.0)
    availability_pct: Mapped[float] = mapped_column(Float, default=99.99)
    cost_per_req_usd: Mapped[float] = mapped_column(Float, default=0.00001)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class DatabaseAsset(Base):
    __tablename__ = "database_assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    engine: Mapped[str] = mapped_column(String(60), default="PostgreSQL 16")
    host: Mapped[str] = mapped_column(String(200), default="pg-prod-01.internal")
    database_name: Mapped[str] = mapped_column(String(120), nullable=False)
    schema_name: Mapped[str] = mapped_column(String(120), default="public")
    table_name: Mapped[str] = mapped_column(String(150), nullable=False)
    columns_json: Mapped[list] = mapped_column(JSON, default=list)
    ownership_team_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    classification: Mapped[str] = mapped_column(String(40), default="confidential")
    p50_query_ms: Mapped[float] = mapped_column(Float, default=1.5)
    p95_query_ms: Mapped[float] = mapped_column(Float, default=6.2)
    p99_query_ms: Mapped[float] = mapped_column(Float, default=18.4)
    connection_pool_pct: Mapped[float] = mapped_column(Float, default=42.0)
    lock_waits: Mapped[int] = mapped_column(Integer, default=0)
    cache_hit_ratio: Mapped[float] = mapped_column(Float, default=99.2)
    monthly_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class DataPipeline(Base):
    __tablename__ = "data_pipelines"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    orchestrator: Mapped[str] = mapped_column(String(60), default="dbt / Airflow")
    source_assets_json: Mapped[list] = mapped_column(JSON, default=list)
    target_assets_json: Mapped[list] = mapped_column(JSON, default=list)
    column_lineage_json: Mapped[list] = mapped_column(JSON, default=list)
    freshness_minutes: Mapped[int] = mapped_column(Integer, default=15)
    completeness_pct: Mapped[float] = mapped_column(Float, default=99.8)
    quality_score: Mapped[float] = mapped_column(Float, default=97.5)
    status: Mapped[str] = mapped_column(String(40), default="healthy")
    last_run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class Repository(Base):
    __tablename__ = "repositories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    provider: Mapped[str] = mapped_column(String(40), default="GitHub")
    full_name: Mapped[str] = mapped_column(String(250), nullable=False)
    default_branch: Mapped[str] = mapped_column(String(80), default="main")
    test_coverage_pct: Mapped[float] = mapped_column(Float, default=84.0)
    tech_debt_hours: Mapped[float] = mapped_column(Float, default=18.5)
    open_prs: Mapped[int] = mapped_column(Integer, default=2)
    recent_commits_json: Mapped[list] = mapped_column(JSON, default=list)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class AIAgent(Base):
    __tablename__ = "ai_agents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    agent_code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    model_provider: Mapped[str] = mapped_column(String(60), default="Google Gemini")
    model_name: Mapped[str] = mapped_column(String(100), default="gemini-2.5-pro")
    system_prompt: Mapped[str] = mapped_column(Text, default="")
    prompt_version: Mapped[str] = mapped_column(String(30), default="v1.0")
    tools_json: Mapped[list] = mapped_column(JSON, default=list)
    mcp_servers_json: Mapped[list] = mapped_column(JSON, default=list)
    permissions_json: Mapped[list] = mapped_column(JSON, default=list)
    monthly_budget_usd: Mapped[float] = mapped_column(Float, default=500.0)
    timeout_sec: Mapped[int] = mapped_column(Integer, default=120)
    retry_policy: Mapped[str] = mapped_column(String(60), default="exponential_backoff_3x")
    requires_hitl: Mapped[bool] = mapped_column(Boolean, default=True)
    eval_score: Mapped[float] = mapped_column(Float, default=0.94)
    failure_rate_pct: Mapped[float] = mapped_column(Float, default=1.8)
    status: Mapped[str] = mapped_column(String(40), default="active")
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class AIExecution(Base):
    __tablename__ = "ai_executions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    agent_id: Mapped[str] = mapped_column(ForeignKey("ai_agents.id"), nullable=False)
    session_id: Mapped[str] = mapped_column(String(100), nullable=False)
    trace_id: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    model_provider: Mapped[str] = mapped_column(String(60), default="Google Gemini")
    model_name: Mapped[str] = mapped_column(String(100), default="gemini-2.5-pro")
    prompt_version: Mapped[str] = mapped_column(String(30), default="v1.0")
    input_tokens: Mapped[int] = mapped_column(Integer, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0)
    cached_tokens: Mapped[int] = mapped_column(Integer, default=0)
    reasoning_tokens: Mapped[int] = mapped_column(Integer, default=0)
    ttft_ms: Mapped[float] = mapped_column(Float, default=0.0)
    total_latency_ms: Mapped[float] = mapped_column(Float, default=0.0)
    tokens_per_sec: Mapped[float] = mapped_column(Float, default=0.0)
    input_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    output_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    total_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(40), default="succeeded")
    guardrail_decision: Mapped[str] = mapped_column(String(40), default="passed")
    human_approval_status: Mapped[str] = mapped_column(String(40), default="approved")
    eval_score: Mapped[float] = mapped_column(Float, default=0.95)
    decision_summary: Mapped[str] = mapped_column(Text, default="")
    steps_json: Mapped[list] = mapped_column(JSON, default=list)
    metric_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class TelemetryHistogram(Base):
    __tablename__ = "telemetry_histograms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    endpoint_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    window_label: Mapped[str] = mapped_column(String(30), default="1h")
    bucket_counts_json: Mapped[dict] = mapped_column(JSON, default=dict)
    sample_count: Mapped[int] = mapped_column(Integer, default=0)
    sampling_coverage_pct: Mapped[float] = mapped_column(Float, default=100.0)
    computed_p50_ms: Mapped[float] = mapped_column(Float, default=0.0)
    computed_p95_ms: Mapped[float] = mapped_column(Float, default=0.0)
    computed_p99_ms: Mapped[float] = mapped_column(Float, default=0.0)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class TraceSpan(Base):
    __tablename__ = "trace_spans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    trace_id: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    parent_span_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    operation_name: Mapped[str] = mapped_column(String(200), nullable=False)
    span_kind: Mapped[str] = mapped_column(String(40), default="SERVER")
    start_offset_ms: Mapped[float] = mapped_column(Float, default=0.0)
    duration_ms: Mapped[float] = mapped_column(Float, default=10.0)
    status_code: Mapped[str] = mapped_column(String(30), default="OK")
    attributes_json: Mapped[dict] = mapped_column(JSON, default=dict)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Deployment(Base):
    __tablename__ = "deployments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    version: Mapped[str] = mapped_column(String(60), nullable=False)
    environment: Mapped[str] = mapped_column(String(40), default="production")
    strategy: Mapped[str] = mapped_column(String(40), default="canary")
    status: Mapped[str] = mapped_column(String(40), default="succeeded")
    commit_sha: Mapped[str] = mapped_column(String(64), default="a1b2c3d")
    deployed_by: Mapped[str] = mapped_column(String(120), default="github-actions")
    change_lead_time_hrs: Mapped[float] = mapped_column(Float, default=4.2)
    p95_before_ms: Mapped[float] = mapped_column(Float, default=42.0)
    p95_after_ms: Mapped[float] = mapped_column(Float, default=44.5)
    error_rate_before: Mapped[float] = mapped_column(Float, default=0.08)
    error_rate_after: Mapped[float] = mapped_column(Float, default=0.09)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    deployed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class TestCase(Base):
    __tablename__ = "test_cases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    requirement_id: Mapped[str | None] = mapped_column(ForeignKey("requirements.id"), nullable=True)
    service_id: Mapped[str | None] = mapped_column(ForeignKey("services.id"), nullable=True)
    test_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(250), nullable=False)
    test_type: Mapped[str] = mapped_column(String(40), default="integration")
    status: Mapped[str] = mapped_column(String(30), default="passed")
    coverage_pct: Mapped[float] = mapped_column(Float, default=88.0)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    last_run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"), nullable=False)
    incident_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="sev2")
    status: Mapped[str] = mapped_column(String(30), default="open")
    commander_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    sli_impact: Mapped[str] = mapped_column(String(200), default="P99 latency spike > 450ms")
    probable_correlations_json: Mapped[list] = mapped_column(JSON, default=list)
    timeline_json: Mapped[list] = mapped_column(JSON, default=list)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class InfraResource(Base):
    __tablename__ = "infra_resources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    service_id: Mapped[str | None] = mapped_column(ForeignKey("services.id"), nullable=True)
    provider: Mapped[str] = mapped_column(String(40), default="AWS")
    resource_type: Mapped[str] = mapped_column(String(80), default="EKS Cluster")
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    region: Mapped[str] = mapped_column(String(60), default="us-east-1")
    cpu_pct: Mapped[float] = mapped_column(Float, default=48.0)
    ram_pct: Mapped[float] = mapped_column(Float, default=61.0)
    gpu_pct: Mapped[float] = mapped_column(Float, default=0.0)
    monthly_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(30), default="healthy")
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class CostRecord(Base):
    __tablename__ = "cost_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    dimension_type: Mapped[str] = mapped_column(String(40), nullable=False)
    dimension_id: Mapped[str] = mapped_column(String(36), nullable=False)
    dimension_name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)  # cloud|ai_tokens|gpu|storage|network
    amount_usd: Mapped[float] = mapped_column(Float, default=0.0)
    cost_basis: Mapped[str] = mapped_column(String(30), default="measured")  # measured|allocated|estimated
    period_month: Mapped[str] = mapped_column(String(20), default="2026-12")
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class GovernanceControl(Base):
    __tablename__ = "governance_controls"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    framework: Mapped[str] = mapped_column(String(50), nullable=False)
    control_code: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(250), nullable=False)
    owner_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    evidence_count: Mapped[int] = mapped_column(Integer, default=0)
    review_status: Mapped[str] = mapped_column(String(40), default="pending_evidence")
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(40), default="architecture")
    title: Mapped[str] = mapped_column(String(250), nullable=False)
    content_md: Mapped[str] = mapped_column(Text, default="")
    linked_entity_type: Mapped[str | None] = mapped_column(String(60), nullable=True)
    linked_entity_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    owner_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    version: Mapped[str] = mapped_column(String(20), default="1.0")
    is_stale: Mapped[bool] = mapped_column(Boolean, default=False)
    data_origin: Mapped[str] = mapped_column(String(30), default="demonstration")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class IntegrationConnector(Base):
    __tablename__ = "integrations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"), nullable=False)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="connected")
    read_only: Mapped[bool] = mapped_column(Boolean, default=True)
    discovered_entities_count: Mapped[int] = mapped_column(Integer, default=0)
    config_summary_json: Mapped[dict] = mapped_column(JSON, default=dict)
    last_sync_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class KGNode(Base):
    __tablename__ = "kg_nodes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    entity_type: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    entity_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(250), index=True, nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="")
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    owner_team_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class KGEdge(Base):
    __tablename__ = "kg_edges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    source_node_id: Mapped[str] = mapped_column(ForeignKey("kg_nodes.id"), index=True, nullable=False)
    target_node_id: Mapped[str] = mapped_column(ForeignKey("kg_nodes.id"), index=True, nullable=False)
    relationship_type: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    source_system: Mapped[str] = mapped_column(String(100), default="engineering_os")
    discovery_method: Mapped[str] = mapped_column(String(40), default="manual_verified")
    confidence: Mapped[float] = mapped_column(Float, default=1.0)
    version: Mapped[str] = mapped_column(String(20), default="1.0")
    evidence_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    last_verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(String(36), nullable=False)
    actor_id: Mapped[str] = mapped_column(String(36), nullable=False)
    actor_email: Mapped[str] = mapped_column(String(255), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False)
    details_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
