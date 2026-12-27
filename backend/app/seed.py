from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.entities import (
    AIAgent,
    AIExecution,
    APIEndpoint,
    ArchitectureDiagram,
    AuditLog,
    BusinessRule,
    CostRecord,
    DatabaseAsset,
    DataPipeline,
    Department,
    Deployment,
    Document,
    GovernanceControl,
    Incident,
    InfraResource,
    IntegrationConnector,
    Organization,
    Person,
    Repository,
    Requirement,
    Service,
    Team,
    TelemetryHistogram,
    TestCase,
    TraceSpan,
    WorkItem,
)
from app.services.graph_service import link_nodes, upsert_node
from app.services.telemetry_service import compute_all_percentiles


def seed_database(db: Session) -> None:
    if db.query(Organization).first():
        return

    now = datetime.now(timezone.utc)

    # 1. Organization, Departments, Teams, People
    org = Organization(name="Acme Global FinTech", slug="acme-fintech", plan="enterprise")
    db.add(org)
    db.flush()

    dept_core = Department(organization_id=org.id, name="Core Payments & Ledger", budget_monthly_usd=85000.0)
    dept_ai = Department(organization_id=org.id, name="AI Platform & Agent Systems", budget_monthly_usd=62000.0)
    dept_infra = Department(organization_id=org.id, name="Cloud & Reliability Engineering", budget_monthly_usd=54000.0)
    db.add_all([dept_core, dept_ai, dept_infra])
    db.flush()

    team_pay = Team(department_id=dept_core.id, name="Payment Processing", oncall_schedule="payments-primary", capacity_points=45)
    team_ai = Team(department_id=dept_ai.id, name="Agentic Orchestration", oncall_schedule="ai-platform-oncall", capacity_points=38)
    team_sre = Team(department_id=dept_infra.id, name="Platform SRE", oncall_schedule="sre-24x7", capacity_points=42)
    db.add_all([team_pay, team_ai, team_sre])
    db.flush()

    pw = hash_password("EngineeringOS!2026")
    p_admin = Person(
        organization_id=org.id,
        team_id=team_pay.id,
        email="admin@engineeringos.dev",
        full_name="Elena Vance",
        role_title="Principal Enterprise Architect",
        system_role="admin",
        hashed_password=pw,
        skills_json=["Distributed Systems", "Event Sourcing", "PostgreSQL", "AI Architecture", "FinOps"],
        availability_pct=100.0,
        workload_pct=78.0,
    )
    p_mgr = Person(
        organization_id=org.id,
        team_id=team_ai.id,
        email="manager@engineeringos.dev",
        full_name="Marcus Chen",
        role_title="Engineering Manager, AI Platform",
        system_role="manager",
        hashed_password=pw,
        skills_json=["LangGraph", "Python", "Kubernetes", "LLM Evaluation", "Team Leadership"],
        availability_pct=100.0,
        workload_pct=82.0,
    )
    p_sre = Person(
        organization_id=org.id,
        team_id=team_sre.id,
        email="sre@engineeringos.dev",
        full_name="Priya Patel",
        role_title="Staff SRE",
        system_role="sre",
        hashed_password=pw,
        skills_json=["OpenTelemetry", "Terraform", "AWS EKS", "Prometheus", "Incident Command"],
        availability_pct=90.0,
        workload_pct=74.0,
    )
    p_viewer = Person(
        organization_id=org.id,
        team_id=team_pay.id,
        email="viewer@engineeringos.dev",
        full_name="Jordan Taylor",
        role_title="Compliance & Product Analyst",
        system_role="viewer",
        hashed_password=pw,
        skills_json=["SOC 2", "PCI DSS", "Business Analysis"],
        availability_pct=100.0,
        workload_pct=60.0,
    )
    db.add_all([p_admin, p_mgr, p_sre, p_viewer])
    db.flush()

    team_pay.lead_person_id = p_admin.id
    team_ai.lead_person_id = p_mgr.id
    team_sre.lead_person_id = p_sre.id

    # 2. Services
    svc_pay = Service(
        organization_id=org.id,
        team_id=team_pay.id,
        name="payment-gateway-svc",
        service_type="microservice",
        tier="tier-0",
        repository_url="https://github.com/acme-fintech/payment-gateway-svc",
        runtime="Python 3.12 / FastAPI",
        status="healthy",
        slo_target_pct=99.95,
        slo_current_pct=99.97,
        error_budget_remaining_pct=84.2,
        monthly_cost_usd=14200.0,
        security_classification="pci",
    )
    svc_fraud = Service(
        organization_id=org.id,
        team_id=team_ai.id,
        name="fraud-scoring-agent-svc",
        service_type="ai-service",
        tier="tier-1",
        repository_url="https://github.com/acme-fintech/fraud-scoring-agent",
        runtime="Python 3.12 / LangGraph",
        status="degraded",
        slo_target_pct=99.9,
        slo_current_pct=99.72,
        error_budget_remaining_pct=38.0,
        monthly_cost_usd=19850.0,
        security_classification="confidential",
    )
    svc_ledger = Service(
        organization_id=org.id,
        team_id=team_pay.id,
        name="ledger-core-svc",
        service_type="microservice",
        tier="tier-0",
        repository_url="https://github.com/acme-fintech/ledger-core",
        runtime="Go 1.23 / gRPC",
        status="healthy",
        slo_target_pct=99.99,
        slo_current_pct=99.995,
        error_budget_remaining_pct=96.0,
        monthly_cost_usd=11400.0,
        security_classification="pci",
    )
    db.add_all([svc_pay, svc_fraud, svc_ledger])
    db.flush()

    # 3. Requirements & Business Rules
    req1 = Requirement(
        organization_id=org.id,
        req_code="REQ-PAY-001",
        title="High-Value Cross-Border Payment Fraud & Dual Approval",
        description="Transactions > $10,000 USD require real-time AI fraud risk scoring and compliance dual-approval.",
        req_type="regulatory",
        priority="critical",
        status="approved",
        owner_id=p_admin.id,
        acceptance_criteria_json=[
            "Fraud score evaluated in < 120ms P95",
            "Transactions >= $10,000 routed to compliance hold if risk_score >= 0.65",
            "Immutable audit trail recorded for every decision",
        ],
    )
    req2 = Requirement(
        organization_id=org.id,
        req_code="REQ-AI-004",
        title="Bounded Autonomous Agent Execution with HITL Gate",
        description="All production AI agents must enforce token budgets, tool allowlists, and human approval for schema/prod mutations.",
        req_type="nfr",
        priority="high",
        status="approved",
        owner_id=p_mgr.id,
        acceptance_criteria_json=[
            "Agent budget cap enforced per execution",
            "No raw chain-of-thought exposed in telemetry",
        ],
    )
    db.add_all([req1, req2])
    db.flush()

    rule1 = BusinessRule(
        organization_id=org.id,
        rule_code="BR-PAY-101",
        name="Cross-Border Fraud & Approval Threshold",
        description="Determines whether a payment is auto-approved, challenged with MFA, or held for manual review.",
        business_purpose="Prevent fraudulent high-value settlements while minimizing false-positive friction.",
        business_owner_id=p_viewer.id,
        technical_owner_id=p_admin.id,
        input_params_json=[
            {"name": "amount_usd", "type": "number"},
            {"name": "risk_score", "type": "number"},
            {"name": "country_tier", "type": "string"},
        ],
        output_params_json=[
            {"name": "decision", "type": "string"},
            {"name": "require_mfa", "type": "boolean"},
        ],
        conditions_json=["amount_usd > 10000 AND risk_score >= 0.65 -> HOLD_COMPLIANCE"],
        decision_table_json=[
            {"when": {"amount_usd": {"gte": 10000}, "risk_score": {"gte": 0.65}}, "then": {"decision": "HOLD_COMPLIANCE", "require_mfa": True}},
            {"when": {"amount_usd": {"gte": 10000}, "risk_score": {"lt": 0.65}}, "then": {"decision": "CHALLENGE_MFA", "require_mfa": True}},
            {"when": {"amount_usd": {"lt": 10000}, "risk_score": {"gte": 0.85}}, "then": {"decision": "BLOCK_FRAUD", "require_mfa": False}},
            {"when": {"amount_usd": {"lt": 10000}, "risk_score": {"lt": 0.85}}, "then": {"decision": "AUTO_APPROVE", "require_mfa": False}},
        ],
        expression="if amount_usd >= 10000 and risk_score >= 0.65 then HOLD_COMPLIANCE",
        version="2.4.0",
        approval_status="approved",
        execution_count=1842900,
        avg_latency_ms=1.8,
        change_history_json=[
            {"version": "2.4.0", "date": "2026-12-10", "author": "Elena Vance", "note": "Lowered risk_score threshold from 0.75 to 0.65"},
            {"version": "2.3.0", "date": "2026-10-02", "author": "Elena Vance", "note": "Added MFA challenge tier"},
        ],
    )
    rule2 = BusinessRule(
        organization_id=org.id,
        rule_code="BR-AI-202",
        name="Agent Token Budget & Guardrail Policy",
        description="Enforces per-task token ceiling and blocks PII egress in model prompts.",
        business_purpose="Control LLM FinOps spend and prevent sensitive data leakage.",
        business_owner_id=p_mgr.id,
        technical_owner_id=p_mgr.id,
        input_params_json=[{"name": "estimated_tokens", "type": "number"}, {"name": "contains_pii", "type": "boolean"}],
        output_params_json=[{"name": "allowed", "type": "boolean"}],
        decision_table_json=[
            {"when": {"contains_pii": True}, "then": {"allowed": False, "reason": "PII_REDACTED_BLOCK"}},
            {"when": {"estimated_tokens": {"gt": 50000}}, "then": {"allowed": False, "reason": "BUDGET_EXCEEDED"}},
            {"when": {"contains_pii": False, "estimated_tokens": {"lt": 50001}}, "then": {"allowed": True, "reason": "OK"}},
        ],
        expression="not contains_pii and estimated_tokens <= 50000",
        version="1.2.0",
        approval_status="approved",
        execution_count=412000,
        avg_latency_ms=0.9,
    )
    db.add_all([rule1, rule2])
    db.flush()

    # 4. 10-Level Work Hierarchy
    w_port = WorkItem(organization_id=org.id, level="portfolio", item_code="PORT-01", title="Global Payments Modernization", status="in_progress", priority="critical", assignee_type="human", assignee_person_id=p_admin.id, budget_usd=450000)
    db.add(w_port)
    db.flush()
    w_proj = WorkItem(organization_id=org.id, parent_id=w_port.id, level="project", item_code="PRJ-101", title="Real-Time AI Fraud Gate", status="in_progress", priority="high", assignee_type="hybrid", assignee_person_id=p_mgr.id, service_id=svc_fraud.id, requirement_id=req1.id, sprint_name="Sprint 24", estimated_hours=160, actual_hours=112, budget_usd=65000, due_date="2027-01-15")
    db.add(w_proj)
    db.flush()
    w_story = WorkItem(organization_id=org.id, parent_id=w_proj.id, level="story", item_code="STR-402", title="Implement sub-100ms Vector Fraud Retrieval", status="in_progress", priority="high", assignee_type="hybrid", assignee_person_id=p_admin.id, service_id=svc_fraud.id, requirement_id=req1.id, sprint_name="Sprint 24", estimated_hours=24, actual_hours=18)
    w_task_ai = WorkItem(organization_id=org.id, parent_id=w_proj.id, level="task", item_code="TSK-889", title="Generate regression tests for BR-PAY-101", status="done", priority="medium", assignee_type="agent", service_id=svc_pay.id, requirement_id=req1.id, sprint_name="Sprint 24", estimated_hours=4, actual_hours=0.5)
    w_task_risk = WorkItem(organization_id=org.id, parent_id=w_proj.id, level="task", item_code="TSK-894", title="Resolve connection pool saturation on ledger_tx", status="blocked", priority="critical", assignee_type="human", assignee_person_id=p_sre.id, service_id=svc_ledger.id, sprint_name="Sprint 24", estimated_hours=12, actual_hours=6)
    db.add_all([w_story, w_task_ai, w_task_risk])
    db.flush()

    # 5. APIs, Databases, Pipelines, Repositories
    api_pay = APIEndpoint(
        service_id=svc_pay.id,
        protocol="REST",
        method="POST",
        path="/api/v2/payments/authorize",
        version="v2",
        auth_method="mTLS + OAuth2",
        business_purpose="Authorizes card & ACH settlements against BR-PAY-101",
        rps=1420.5,
        p50_ms=28.4,
        p95_ms=89.2,
        p99_ms=164.0,
        error_rate_pct=0.04,
        availability_pct=99.98,
        cost_per_req_usd=0.000018,
    )
    api_fraud = APIEndpoint(
        service_id=svc_fraud.id,
        protocol="gRPC",
        method="POST",
        path="/fraud.v1.ScoringService/EvaluateRisk",
        version="v1",
        auth_method="SPIFFE mTLS",
        business_purpose="Real-time AI agent risk scoring for payment transactions",
        rps=1390.0,
        p50_ms=44.0,
        p95_ms=142.5,
        p99_ms=318.0,
        error_rate_pct=0.28,
        availability_pct=99.72,
        cost_per_req_usd=0.00042,
    )
    db.add_all([api_pay, api_fraud])
    db.flush()

    db_tx = DatabaseAsset(
        service_id=svc_ledger.id,
        engine="PostgreSQL 16",
        host="pg-ledger-prod.internal",
        database_name="ledger_prod",
        schema_name="core",
        table_name="payment_transactions",
        columns_json=[
            {"name": "transaction_id", "type": "uuid", "pk": True, "classification": "internal"},
            {"name": "account_id", "type": "uuid", "fk": "core.accounts.id", "classification": "confidential"},
            {"name": "amount_usd", "type": "numeric(18,2)", "classification": "pci"},
            {"name": "risk_score", "type": "float8", "classification": "internal"},
            {"name": "decision_status", "type": "varchar(40)", "classification": "internal"},
        ],
        ownership_team_id=team_pay.id,
        classification="pci",
        p50_query_ms=1.8,
        p95_query_ms=8.4,
        p99_query_ms=26.1,
        connection_pool_pct=78.5,
        lock_waits=3,
        monthly_cost_usd=3400.0,
    )
    db_vec = DatabaseAsset(
        service_id=svc_fraud.id,
        engine="pgvector / Qdrant",
        host="vec-fraud-prod.internal",
        database_name="fraud_vectors",
        schema_name="embeddings",
        table_name="merchant_behavior_vectors",
        columns_json=[
            {"name": "merchant_id", "type": "uuid", "pk": True, "classification": "internal"},
            {"name": "embedding_1536", "type": "vector(1536)", "classification": "internal"},
            {"name": "updated_at", "type": "timestamptz", "classification": "internal"},
        ],
        ownership_team_id=team_ai.id,
        classification="internal",
        p50_query_ms=11.2,
        p95_query_ms=38.6,
        p99_query_ms=84.0,
        connection_pool_pct=52.0,
        monthly_cost_usd=1850.0,
    )
    db.add_all([db_tx, db_vec])
    db.flush()

    pipe1 = DataPipeline(
        organization_id=org.id,
        name="payments-to-fraud-feature-stream",
        orchestrator="Apache Kafka + Flink",
        source_assets_json=["core.payment_transactions"],
        target_assets_json=["embeddings.merchant_behavior_vectors", "snowflake.analytics.fraud_features"],
        column_lineage_json=[
            {"source": "core.payment_transactions.amount_usd", "target": "fraud_features.rolling_30d_volume", "transform": "SUM(amount_usd) OVER 30d"},
            {"source": "core.payment_transactions.risk_score", "target": "merchant_behavior_vectors.embedding_1536", "transform": "text-embedding-3-small"},
        ],
        freshness_minutes=2,
        completeness_pct=99.94,
        quality_score=98.6,
        status="healthy",
    )
    db.add(pipe1)

    repo1 = Repository(
        service_id=svc_pay.id,
        provider="GitHub",
        full_name="acme-fintech/payment-gateway-svc",
        default_branch="main",
        test_coverage_pct=89.4,
        tech_debt_hours=14.0,
        open_prs=3,
        recent_commits_json=[
            {"sha": "8f31a2c", "message": "feat: enforce BR-PAY-101 v2.4.0 threshold", "author": "Elena Vance"},
            {"sha": "4b19d0e", "message": "perf: reduce OTel span allocation overhead", "author": "Priya Patel"},
        ],
    )
    db.add(repo1)

    # 6. Architecture Diagrams (Designed vs Observed for Drift Detection)
    diag_designed = ArchitectureDiagram(
        organization_id=org.id,
        name="Payment & AI Fraud Reference Architecture (HLD)",
        diagram_type="hld",
        mode="designed",
        version="2.1",
        tdrc_status="approved",
        nodes_json=[
            {"id": "n1", "type": "api_gateway", "label": "Kong API Gateway", "x": 60, "y": 140, "team": "Platform SRE", "cost": 1200},
            {"id": "n2", "type": "microservice", "label": "payment-gateway-svc", "x": 300, "y": 140, "team": "Payment Processing", "cost": 14200, "entity_id": svc_pay.id},
            {"id": "n3", "type": "ai_agent", "label": "fraud-scoring-agent-svc", "x": 560, "y": 60, "team": "Agentic Orchestration", "cost": 19850, "entity_id": svc_fraud.id},
            {"id": "n4", "type": "microservice", "label": "ledger-core-svc", "x": 560, "y": 230, "team": "Payment Processing", "cost": 11400, "entity_id": svc_ledger.id},
            {"id": "n5", "type": "database", "label": "PostgreSQL (ledger_prod)", "x": 820, "y": 230, "team": "Payment Processing", "cost": 3400, "entity_id": db_tx.id},
            {"id": "n6", "type": "vector_db", "label": "Vector DB (fraud_vectors)", "x": 820, "y": 60, "team": "Agentic Orchestration", "cost": 1850, "entity_id": db_vec.id},
        ],
        edges_json=[
            {"id": "e1", "source": "n1", "target": "n2", "label": "HTTPS / OAuth2"},
            {"id": "e2", "source": "n2", "target": "n3", "label": "gRPC EvaluateRisk"},
            {"id": "e3", "source": "n2", "target": "n4", "label": "gRPC CommitLedger"},
            {"id": "e4", "source": "n3", "target": "n6", "label": "Vector Search"},
            {"id": "e5", "source": "n4", "target": "n5", "label": "SQL Read/Write"},
        ],
    )
    diag_observed = ArchitectureDiagram(
        organization_id=org.id,
        name="Observed Runtime Topology (OTel + K8s)",
        diagram_type="hld",
        mode="observed",
        version="live",
        tdrc_status="observed_drift_detected",
        nodes_json=diag_designed.nodes_json + [
            {"id": "n7", "type": "external_api", "label": "undocumented-geoip-api", "x": 560, "y": 340, "team": "Unassigned (DRIFT)", "cost": 420}
        ],
        edges_json=diag_designed.edges_json + [
            {"id": "e6", "source": "n2", "target": "n7", "label": "UNDOCUMENTED HTTP CALL"}
        ],
    )
    db.add_all([diag_designed, diag_observed])

    # 7. AI Agents & Executions
    ag_arch = AIAgent(
        organization_id=org.id,
        agent_code="AGT-ARCH-01",
        name="Solution Architect Agent",
        role="Solution Architect Agent",
        description="Analyzes business requirements against the Knowledge Graph to generate HLD/LLD & impact reports.",
        model_provider="Google Gemini",
        model_name="gemini-2.5-pro",
        system_prompt="You are a principal solution architect operating under least-privilege read-only graph access.",
        prompt_version="v3.1",
        tools_json=["knowledge_graph_query", "impact_analysis", "adr_generator"],
        mcp_servers_json=["mcp-github-readonly", "mcp-openapi-catalog"],
        permissions_json=["read:requirements", "read:architecture", "write:draft_adr"],
        monthly_budget_usd=1200.0,
        requires_hitl=True,
        eval_score=0.96,
        failure_rate_pct=1.1,
    )
    ag_fraud = AIAgent(
        organization_id=org.id,
        agent_code="AGT-FRAUD-02",
        name="Fraud Scoring Agent",
        role="Incident Analysis Agent",
        description="Evaluates anomalous transaction patterns using vector similarity and business rule BR-PAY-101.",
        model_provider="Anthropic",
        model_name="claude-3-7-sonnet",
        system_prompt="Score payment risk deterministically and cite matching merchant vector evidence.",
        prompt_version="v2.8",
        tools_json=["vector_search", "rule_lookup"],
        mcp_servers_json=["mcp-pgvector"],
        permissions_json=["read:transactions", "emit:risk_score"],
        monthly_budget_usd=4500.0,
        requires_hitl=False,
        eval_score=0.93,
        failure_rate_pct=2.4,
    )
    ag_test = AIAgent(
        organization_id=org.id,
        agent_code="AGT-TEST-03",
        name="Testing & QA Agent",
        role="Testing Agent",
        description="Generates isolated unit & regression tests linked to requirements traceability matrix.",
        model_provider="OpenAI",
        model_name="gpt-4.1",
        system_prompt="Generate deterministic pytest/vitest suites with explicit requirement IDs.",
        prompt_version="v1.9",
        tools_json=["repo_read", "pytest_runner"],
        mcp_servers_json=["mcp-ci-sandbox"],
        permissions_json=["read:repo", "write:test_branch"],
        monthly_budget_usd=800.0,
        requires_hitl=True,
        eval_score=0.95,
        failure_rate_pct=1.5,
    )
    db.add_all([ag_arch, ag_fraud, ag_test])
    db.flush()

    ex1 = AIExecution(
        organization_id=org.id,
        agent_id=ag_fraud.id,
        session_id="sess-9921a",
        trace_id="tr-9f8e7d6c5b4a",
        model_provider="Anthropic",
        model_name="claude-3-7-sonnet",
        prompt_version="v2.8",
        input_tokens=2840,
        output_tokens=412,
        cached_tokens=1200,
        reasoning_tokens=180,
        ttft_ms=112.0,
        total_latency_ms=640.0,
        tokens_per_sec=68.5,
        input_cost_usd=0.0085,
        output_cost_usd=0.0062,
        total_cost_usd=0.0147,
        status="succeeded",
        guardrail_decision="passed",
        human_approval_status="auto_approved",
        eval_score=0.97,
        decision_summary="Scored transaction $14,200 as risk_score=0.71; triggered BR-PAY-101 HOLD_COMPLIANCE.",
        steps_json=[
            {"step": "User Request", "duration_ms": 2, "detail": "EvaluateRisk for tx_88412 ($14,200)"},
            {"step": "Agent Selection", "duration_ms": 4, "detail": "Routed to Fraud Scoring Agent (AGT-FRAUD-02)"},
            {"step": "Context Retrieval", "duration_ms": 38, "detail": "Retrieved 5 similar merchant vectors from pgvector"},
            {"step": "Model Invocation", "duration_ms": 490, "detail": "claude-3-7-sonnet (2840 in / 412 out)"},
            {"step": "Tool Invocation", "duration_ms": 18, "detail": "rule_lookup(BR-PAY-101 v2.4.0)"},
            {"step": "Validation", "duration_ms": 6, "detail": "Guardrail PII check passed; schema valid"},
            {"step": "Final Response", "duration_ms": 2, "detail": "risk_score=0.71, decision=HOLD_COMPLIANCE"},
        ],
    )
    db.add(ex1)

    # 8. Mergeable Latency Histograms & Distributed Trace Spans
    buckets = {"5": 120, "10": 480, "25": 2100, "50": 1850, "100": 620, "250": 140, "500": 28, "1000": 6, "2500": 1, "5000": 0, "10000": 0, "+Inf": 0}
    pcts = compute_all_percentiles(buckets)
    hist1 = TelemetryHistogram(
        service_id=svc_pay.id,
        endpoint_id=api_pay.id,
        window_label="1h",
        bucket_counts_json=buckets,
        sample_count=pcts["sample_count"],
        sampling_coverage_pct=100.0,
        computed_p50_ms=pcts["p50_ms"],
        computed_p95_ms=pcts["p95_ms"],
        computed_p99_ms=pcts["p99_ms"],
    )
    db.add(hist1)

    spans = [
        TraceSpan(trace_id="tr-9f8e7d6c5b4a", parent_span_id=None, service_id=svc_pay.id, operation_name="POST /api/v2/payments/authorize", span_kind="SERVER", start_offset_ms=0.0, duration_ms=164.0, status_code="OK"),
        TraceSpan(trace_id="tr-9f8e7d6c5b4a", parent_span_id="root", service_id=svc_pay.id, operation_name="BusinessRule: BR-PAY-101", span_kind="INTERNAL", start_offset_ms=4.0, duration_ms=2.1, status_code="OK"),
        TraceSpan(trace_id="tr-9f8e7d6c5b4a", parent_span_id="root", service_id=svc_fraud.id, operation_name="gRPC EvaluateRisk", span_kind="CLIENT", start_offset_ms=8.0, duration_ms=112.0, status_code="OK"),
        TraceSpan(trace_id="tr-9f8e7d6c5b4a", parent_span_id="fraud", service_id=svc_fraud.id, operation_name="pgvector: merchant_behavior_vectors", span_kind="DB", start_offset_ms=18.0, duration_ms=38.0, status_code="OK"),
        TraceSpan(trace_id="tr-9f8e7d6c5b4a", parent_span_id="root", service_id=svc_ledger.id, operation_name="gRPC CommitLedger", span_kind="CLIENT", start_offset_ms=122.0, duration_ms=39.0, status_code="OK"),
    ]
    db.add_all(spans)

    # 9. Deployments, Test Cases, Incidents, Infra, FinOps, Governance, Docs, Integrations
    dep1 = Deployment(
        service_id=svc_fraud.id,
        version="v2.14.3",
        environment="production",
        strategy="canary",
        status="succeeded",
        commit_sha="9c41e2b",
        deployed_by="github-actions",
        change_lead_time_hrs=3.4,
        p95_before_ms=98.0,
        p95_after_ms=142.5,
        error_rate_before=0.11,
        error_rate_after=0.28,
        deployed_at=now - timedelta(hours=14),
    )
    dep2 = Deployment(
        service_id=svc_pay.id,
        version="v4.8.0",
        environment="production",
        strategy="blue-green",
        status="succeeded",
        commit_sha="8f31a2c",
        deployed_by="Elena Vance",
        change_lead_time_hrs=5.1,
        p95_before_ms=91.0,
        p95_after_ms=89.2,
        error_rate_before=0.05,
        error_rate_after=0.04,
        deployed_at=now - timedelta(days=2),
    )
    db.add_all([dep1, dep2])

    tc1 = TestCase(requirement_id=req1.id, service_id=svc_pay.id, test_code="TC-PAY-011", title="Verify BR-PAY-101 holds >= $10k high-risk tx", test_type="integration", status="passed", coverage_pct=94.2)
    tc2 = TestCase(requirement_id=req2.id, service_id=svc_fraud.id, test_code="TC-AI-008", title="Verify PII redaction guardrail blocks raw SSN", test_type="ai_eval", status="passed", coverage_pct=91.0)
    db.add_all([tc1, tc2])

    inc1 = Incident(
        service_id=svc_fraud.id,
        incident_code="INC-2026-042",
        title="Elevated P95/P99 latency on Fraud Scoring Agent",
        severity="sev2",
        status="open",
        commander_id=p_sre.id,
        sli_impact="P95 increased from 98ms to 142.5ms (+45%)",
        probable_correlations_json=[
            {"type": "deployment", "ref": "v2.14.3", "confidence": 0.84, "note": "Correlation only (not confirmed root cause): deployed 14h ago before latency shift"},
            {"type": "database", "ref": "merchant_behavior_vectors", "confidence": 0.62, "note": "Vector index scan time +22ms"},
        ],
        timeline_json=[
            {"time": "14:02 UTC", "event": "SLO burn rate alert triggered (>2x)"},
            {"time": "14:06 UTC", "event": "Priya Patel assigned Incident Commander"},
        ],
    )
    db.add(inc1)

    infra1 = InfraResource(service_id=svc_pay.id, provider="AWS", resource_type="EKS Cluster", name="eks-prod-payments-us-east-1", region="us-east-1", cpu_pct=54.0, ram_pct=66.0, gpu_pct=0.0, monthly_cost_usd=9800.0)
    infra2 = InfraResource(service_id=svc_fraud.id, provider="GCP", resource_type="GKE GPU NodePool", name="gke-ai-a100-pool", region="us-central1", cpu_pct=62.0, ram_pct=71.0, gpu_pct=78.4, monthly_cost_usd=14200.0)
    db.add_all([infra1, infra2])

    costs = [
        CostRecord(organization_id=org.id, dimension_type="service", dimension_id=svc_pay.id, dimension_name="payment-gateway-svc", category="cloud", amount_usd=14200.0, cost_basis="measured"),
        CostRecord(organization_id=org.id, dimension_type="service", dimension_id=svc_fraud.id, dimension_name="fraud-scoring-agent-svc", category="ai_tokens", amount_usd=5650.0, cost_basis="measured"),
        CostRecord(organization_id=org.id, dimension_type="service", dimension_id=svc_fraud.id, dimension_name="fraud-scoring-agent-svc", category="gpu", amount_usd=14200.0, cost_basis="allocated"),
        CostRecord(organization_id=org.id, dimension_type="service", dimension_id=svc_ledger.id, dimension_name="ledger-core-svc", category="storage", amount_usd=3400.0, cost_basis="measured"),
    ]
    db.add_all(costs)

    gov1 = GovernanceControl(organization_id=org.id, framework="SOC2", control_code="CC6.1", title="Logical Access & RBAC Enforcement", owner_id=p_admin.id, evidence_count=14, review_status="verified", last_reviewed_at=now - timedelta(days=5))
    gov2 = GovernanceControl(organization_id=org.id, framework="NIST_AI_RMF", control_code="MAP-2.3", title="AI Agent Guardrails & HITL Approval Gates", owner_id=p_mgr.id, evidence_count=8, review_status="verified", last_reviewed_at=now - timedelta(days=2))
    gov3 = GovernanceControl(organization_id=org.id, framework="PCI_DSS", control_code="REQ-3.5", title="Cardholder Data Masking & Encryption", owner_id=p_sre.id, evidence_count=3, review_status="pending_evidence")
    db.add_all([gov1, gov2, gov3])

    doc1 = Document(organization_id=org.id, doc_type="adr", title="ADR-004: Dual-Approval Threshold for Cross-Border Settlements", content_md="# ADR-004\n\nApproved by TDRC. Links `BR-PAY-101` to `payment-gateway-svc`.", linked_entity_type="BusinessRule", linked_entity_id=rule1.id, owner_id=p_admin.id, version="2.0", is_stale=False)
    doc2 = Document(organization_id=org.id, doc_type="runbook", title="Runbook: Fraud Scoring Agent Latency Spike", content_md="# Runbook\n1. Check `v2.14.3` canary metrics.\n2. Inspect `pgvector` index hit ratio.", linked_entity_type="Service", linked_entity_id=svc_fraud.id, owner_id=p_sre.id, version="1.1", is_stale=True)
    db.add_all([doc1, doc2])

    conns = [
        IntegrationConnector(organization_id=org.id, provider="GitHub", category="Source Code", status="connected", read_only=True, discovered_entities_count=42),
        IntegrationConnector(organization_id=org.id, provider="OpenTelemetry Collector", category="Observability", status="connected", read_only=True, discovered_entities_count=185),
        IntegrationConnector(organization_id=org.id, provider="PostgreSQL Metadata", category="Databases", status="connected", read_only=True, discovered_entities_count=28),
        IntegrationConnector(organization_id=org.id, provider="Kubernetes Discovery", category="Infrastructure", status="connected", read_only=True, discovered_entities_count=64),
    ]
    db.add_all(conns)

    # 10. Populate Unified Engineering Knowledge Graph
    n_org = upsert_node(db, "Organization", org.id, org.name, "Enterprise tenant")
    n_pay = upsert_node(db, "Service", svc_pay.id, svc_pay.name, "Tier-0 payment gateway", {"tier": "tier-0"}, team_pay.id)
    n_fraud = upsert_node(db, "Service", svc_fraud.id, svc_fraud.name, "AI fraud scoring service", {"tier": "tier-1"}, team_ai.id)
    n_ledger = upsert_node(db, "Service", svc_ledger.id, svc_ledger.name, "Go/gRPC core ledger", {"tier": "tier-0"}, team_pay.id)
    n_req1 = upsert_node(db, "Requirement", req1.id, f"{req1.req_code}: {req1.title}", req1.description)
    n_rule1 = upsert_node(db, "BusinessRule", rule1.id, f"{rule1.rule_code}: {rule1.name}", rule1.business_purpose)
    n_api_pay = upsert_node(db, "API", api_pay.id, f"{api_pay.method} {api_pay.path}", api_pay.business_purpose)
    n_api_fraud = upsert_node(db, "API", api_fraud.id, f"{api_fraud.method} {api_fraud.path}", api_fraud.business_purpose)
    n_db_tx = upsert_node(db, "Database", db_tx.id, f"{db_tx.schema_name}.{db_tx.table_name}", f"{db_tx.engine} PCI table")
    n_db_vec = upsert_node(db, "Database", db_vec.id, f"{db_vec.schema_name}.{db_vec.table_name}", "pgvector embeddings")
    n_ag_fraud = upsert_node(db, "AIAgent", ag_fraud.id, ag_fraud.name, ag_fraud.description)
    n_inc1 = upsert_node(db, "Incident", inc1.id, f"{inc1.incident_code}: {inc1.title}", inc1.sli_impact)
    n_team_pay = upsert_node(db, "Team", team_pay.id, team_pay.name, "Owns payment & ledger services")

    link_nodes(db, n_team_pay.id, n_pay.id, "OWNS", discovery_method="manual_verified", confidence=1.0)
    link_nodes(db, n_team_pay.id, n_ledger.id, "OWNS", discovery_method="manual_verified", confidence=1.0)
    link_nodes(db, n_pay.id, n_api_pay.id, "IMPLEMENTS", discovery_method="auto_discovered", confidence=0.99)
    link_nodes(db, n_api_pay.id, n_rule1.id, "EXECUTES", discovery_method="runtime_observed", confidence=0.98)
    link_nodes(db, n_rule1.id, n_req1.id, "VALIDATES", discovery_method="manual_verified", confidence=1.0)
    link_nodes(db, n_pay.id, n_fraud.id, "CALLS", discovery_method="runtime_observed", confidence=1.0)
    link_nodes(db, n_pay.id, n_ledger.id, "CALLS", discovery_method="runtime_observed", confidence=1.0)
    link_nodes(db, n_fraud.id, n_api_fraud.id, "IMPLEMENTS", discovery_method="auto_discovered", confidence=0.99)
    link_nodes(db, n_fraud.id, n_ag_fraud.id, "EXECUTES", discovery_method="runtime_observed", confidence=1.0)
    link_nodes(db, n_ag_fraud.id, n_db_vec.id, "READS_FROM", discovery_method="runtime_observed", confidence=0.97)
    link_nodes(db, n_ledger.id, n_db_tx.id, "WRITES_TO", discovery_method="runtime_observed", confidence=1.0)
    link_nodes(db, n_inc1.id, n_fraud.id, "AFFECTS", discovery_method="runtime_observed", confidence=0.95)
    link_nodes(db, n_org.id, n_team_pay.id, "BELONGS_TO", discovery_method="manual_verified", confidence=1.0)

    db.add(
        AuditLog(
            organization_id=org.id,
            actor_id=p_admin.id,
            actor_email=p_admin.email,
            action="seed_platform_demo_data",
            entity_type="Organization",
            entity_id=org.id,
            details_json={"data_origin": "demonstration"},
        )
    )
    db.commit()
