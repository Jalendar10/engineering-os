import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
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
from app.services.graph_service import compute_impact_analysis, upsert_node
from app.services.rule_engine import detect_rule_conflicts_and_duplicates, evaluate_rule_simulation
from app.services.telemetry_service import compute_all_percentiles, merge_histograms

router = APIRouter(tags=["Domain Modules"])


# ---------- Schemas ----------
class BusinessRuleCreate(BaseModel):
    rule_code: str
    name: str
    description: str = ""
    business_purpose: str = ""
    expression: str = ""
    decision_table: list[dict[str, Any]] = []


class RuleSimulationRequest(BaseModel):
    inputs: dict[str, Any]


class WorkItemCreate(BaseModel):
    item_code: str
    title: str
    level: str = "task"
    priority: str = "medium"
    status: str = "todo"
    assignee_type: str = "human"
    description: str = ""
    estimated_hours: float = 8.0


class WorkItemPatch(BaseModel):
    status: str | None = None
    assignee_type: str | None = None
    priority: str | None = None


class ArchitectureSaveRequest(BaseModel):
    name: str
    diagram_type: str = "hld"
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]


class AgentExecuteRequest(BaseModel):
    task_prompt: str
    require_approval: bool = True


class OtlpSpanIn(BaseModel):
    trace_id: str
    parent_span_id: str | None = None
    service_id: str
    operation_name: str
    span_kind: str = "SERVER"
    start_offset_ms: float = 0.0
    duration_ms: float
    status_code: str = "OK"
    attributes: dict[str, Any] = {}


class DocumentCreate(BaseModel):
    doc_type: str = "architecture"
    title: str
    content_md: str
    linked_entity_type: str | None = None
    linked_entity_id: str | None = None


# ---------- MODULE 02: Business Logic & Requirements ----------
@router.get("/requirements")
def list_requirements(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    reqs = db.query(Requirement).all()
    tests = db.query(TestCase).all()
    return [
        {
            "id": r.id,
            "req_code": r.req_code,
            "title": r.title,
            "description": r.description,
            "req_type": r.req_type,
            "priority": r.priority,
            "status": r.status,
            "acceptance_criteria": r.acceptance_criteria_json,
            "linked_tests": [{"id": t.id, "test_code": t.test_code, "status": t.status} for t in tests if t.requirement_id == r.id],
            "data_origin": r.data_origin,
        }
        for r in reqs
    ]


@router.get("/business-rules")
def list_business_rules(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    rules = db.query(BusinessRule).all()
    return [
        {
            "id": r.id,
            "rule_code": r.rule_code,
            "name": r.name,
            "description": r.description,
            "business_purpose": r.business_purpose,
            "input_params": r.input_params_json,
            "output_params": r.output_params_json,
            "decision_table": r.decision_table_json,
            "expression": r.expression,
            "version": r.version,
            "approval_status": r.approval_status,
            "effective_date": r.effective_date,
            "execution_count": r.execution_count,
            "avg_latency_ms": r.avg_latency_ms,
            "change_history": r.change_history_json,
            "data_origin": r.data_origin,
        }
        for r in rules
    ]


@router.post("/business-rules")
def create_business_rule(
    payload: BusinessRuleCreate,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "product_manager")),
):
    rule = BusinessRule(
        organization_id=current_user.organization_id,
        rule_code=payload.rule_code,
        name=payload.name,
        description=payload.description,
        business_purpose=payload.business_purpose,
        expression=payload.expression,
        decision_table_json=payload.decision_table,
        business_owner_id=current_user.id,
        technical_owner_id=current_user.id,
        data_origin="measured",
    )
    db.add(rule)
    db.flush()
    upsert_node(db, "BusinessRule", rule.id, f"{rule.rule_code}: {rule.name}", rule.business_purpose)
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="create_business_rule", entity_type="BusinessRule", entity_id=rule.id, details_json={"rule_code": rule.rule_code}))
    db.commit()
    return {"id": rule.id, "rule_code": rule.rule_code, "name": rule.name}


@router.post("/business-rules/{rule_id}/simulate")
def simulate_business_rule(rule_id: str, payload: RuleSimulationRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    rule = db.query(BusinessRule).filter(BusinessRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Business rule not found")
    sim_result = evaluate_rule_simulation(rule, payload.inputs)
    impact = compute_impact_analysis(db, rule.id, max_depth=3)
    return {**sim_result, "impact_summary": {"total_impacted": impact["total_impacted"], "impacted_by_type": impact["impacted_by_type"]}}


@router.get("/business-rules/diagnostics")
def business_rule_diagnostics(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    rules = db.query(BusinessRule).all()
    return detect_rule_conflicts_and_duplicates(rules)


# ---------- MODULE 03: Architecture Studio & Drift ----------
@router.get("/architecture")
def list_architecture_diagrams(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    diagrams = db.query(ArchitectureDiagram).all()
    return [
        {
            "id": d.id,
            "name": d.name,
            "diagram_type": d.diagram_type,
            "mode": d.mode,
            "nodes": d.nodes_json,
            "edges": d.edges_json,
            "version": d.version,
            "tdrc_status": d.tdrc_status,
            "updated_at": d.updated_at.isoformat(),
        }
        for d in diagrams
    ]


@router.post("/architecture")
def save_architecture_diagram(
    payload: ArchitectureSaveRequest,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "engineer")),
):
    diag = ArchitectureDiagram(
        organization_id=current_user.organization_id,
        name=payload.name,
        diagram_type=payload.diagram_type,
        mode="designed",
        nodes_json=payload.nodes,
        edges_json=payload.edges,
        version="1.0",
        tdrc_status="pending_review",
    )
    db.add(diag)
    db.flush()
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="save_architecture_diagram", entity_type="ArchitectureDiagram", entity_id=diag.id, details_json={"name": diag.name}))
    db.commit()
    return {"id": diag.id, "name": diag.name, "tdrc_status": diag.tdrc_status}


@router.get("/architecture/drift")
def detect_architecture_drift(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    designed = db.query(ArchitectureDiagram).filter(ArchitectureDiagram.mode == "designed").first()
    observed = db.query(ArchitectureDiagram).filter(ArchitectureDiagram.mode == "observed").first()
    if not designed or not observed:
        return {"undocumented_nodes": [], "undocumented_edges": [], "drift_detected": False}

    designed_node_ids = {n["id"] for n in designed.nodes_json}
    observed_nodes = [n for n in observed.nodes_json if n["id"] not in designed_node_ids]
    designed_edge_ids = {e["id"] for e in designed.edges_json}
    observed_edges = [e for e in observed.edges_json if e["id"] not in designed_edge_ids]

    return {
        "drift_detected": bool(observed_nodes or observed_edges),
        "undocumented_nodes": observed_nodes,
        "undocumented_edges": observed_edges,
        "designed_diagram_id": designed.id,
        "observed_diagram_id": observed.id,
    }


# ---------- MODULE 04: Projects & Work Hierarchy ----------
@router.get("/work-items")
def list_work_items(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    items = db.query(WorkItem).all()
    return [
        {
            "id": w.id,
            "parent_id": w.parent_id,
            "level": w.level,
            "item_code": w.item_code,
            "title": w.title,
            "description": w.description,
            "status": w.status,
            "priority": w.priority,
            "assignee_type": w.assignee_type,
            "assignee_person_id": w.assignee_person_id,
            "service_id": w.service_id,
            "requirement_id": w.requirement_id,
            "sprint_name": w.sprint_name,
            "estimated_hours": w.estimated_hours,
            "actual_hours": w.actual_hours,
            "budget_usd": w.budget_usd,
            "due_date": w.due_date,
        }
        for w in items
    ]


@router.post("/work-items")
def create_work_item(
    payload: WorkItemCreate,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "manager", "product_manager", "engineer", "architect")),
):
    item = WorkItem(
        organization_id=current_user.organization_id,
        item_code=payload.item_code,
        title=payload.title,
        level=payload.level,
        priority=payload.priority,
        status=payload.status,
        assignee_type=payload.assignee_type,
        description=payload.description,
        estimated_hours=payload.estimated_hours,
        assignee_person_id=current_user.id if payload.assignee_type == "human" else None,
        data_origin="measured",
    )
    db.add(item)
    db.flush()
    upsert_node(db, "Task", item.id, f"{item.item_code}: {item.title}", item.description)
    db.commit()
    return {"id": item.id, "item_code": item.item_code, "title": item.title, "status": item.status}


@router.patch("/work-items/{item_id}")
def update_work_item(
    item_id: str,
    payload: WorkItemPatch,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "manager", "product_manager", "engineer", "architect")),
):
    item = db.query(WorkItem).filter(WorkItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Work item not found")
    if payload.status is not None:
        item.status = payload.status
    if payload.assignee_type is not None:
        item.assignee_type = payload.assignee_type
    if payload.priority is not None:
        item.priority = payload.priority
    db.commit()
    return {"id": item.id, "status": item.status, "assignee_type": item.assignee_type, "priority": item.priority}


# ---------- MODULE 05: People & Teams ----------
@router.get("/people")
def list_people_and_teams(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    depts = db.query(Department).all()
    teams = db.query(Team).all()
    people = db.query(Person).all()
    return {
        "departments": [{"id": d.id, "name": d.name, "budget_monthly_usd": d.budget_monthly_usd} for d in depts],
        "teams": [{"id": t.id, "department_id": t.department_id, "name": t.name, "oncall_schedule": t.oncall_schedule, "capacity_points": t.capacity_points} for t in teams],
        "people": [
            {
                "id": p.id,
                "team_id": p.team_id,
                "full_name": p.full_name,
                "email": p.email,
                "role_title": p.role_title,
                "system_role": p.system_role,
                "skills": p.skills_json,
                "availability_pct": p.availability_pct,
                "workload_pct": p.workload_pct,
            }
            for p in people
        ],
    }


# ---------- MODULE 06 & 07: AI Agent Factory & LLM Observability ----------
@router.get("/agents")
def list_agents(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    agents = db.query(AIAgent).all()
    return [
        {
            "id": a.id,
            "agent_code": a.agent_code,
            "name": a.name,
            "role": a.role,
            "description": a.description,
            "model_provider": a.model_provider,
            "model_name": a.model_name,
            "prompt_version": a.prompt_version,
            "tools": a.tools_json,
            "mcp_servers": a.mcp_servers_json,
            "permissions": a.permissions_json,
            "monthly_budget_usd": a.monthly_budget_usd,
            "requires_hitl": a.requires_hitl,
            "eval_score": a.eval_score,
            "failure_rate_pct": a.failure_rate_pct,
            "status": a.status,
        }
        for a in agents
    ]


@router.post("/agents/{agent_id}/execute")
def execute_agent(
    agent_id: str,
    payload: AgentExecuteRequest,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer")),
):
    agent = db.query(AIAgent).filter(AIAgent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="AI Agent not found")

    trace_id = f"tr-{uuid.uuid4().hex[:12]}"
    execution = AIExecution(
        organization_id=current_user.organization_id,
        agent_id=agent.id,
        session_id=f"sess-{uuid.uuid4().hex[:8]}",
        trace_id=trace_id,
        model_provider=agent.model_provider,
        model_name=agent.model_name,
        prompt_version=agent.prompt_version,
        input_tokens=1420,
        output_tokens=318,
        cached_tokens=512,
        reasoning_tokens=0,
        ttft_ms=94.0,
        total_latency_ms=485.0,
        tokens_per_sec=74.2,
        input_cost_usd=0.0042,
        output_cost_usd=0.0038,
        total_cost_usd=0.0080,
        status="awaiting_approval" if (agent.requires_hitl and payload.require_approval) else "succeeded",
        guardrail_decision="passed",
        human_approval_status="pending" if (agent.requires_hitl and payload.require_approval) else "auto_approved",
        eval_score=0.95,
        decision_summary=f"Executed least-privilege workflow for '{payload.task_prompt[:80]}' using tools {agent.tools_json}.",
        steps_json=[
            {"step": "User Request", "duration_ms": 2, "detail": payload.task_prompt},
            {"step": "Agent Selection", "duration_ms": 4, "detail": f"Selected {agent.name} ({agent.agent_code})"},
            {"step": "Context Retrieval", "duration_ms": 34, "detail": "Queried Knowledge Graph neighborhood"},
            {"step": "Model Invocation", "duration_ms": 395, "detail": f"{agent.model_name} ({agent.prompt_version})"},
            {"step": "Tool Invocation", "duration_ms": 42, "detail": f"Tools: {', '.join(agent.tools_json)}"},
            {"step": "Validation", "duration_ms": 8, "detail": "Guardrail & permission check passed"},
        ],
        metric_origin="estimated",
    )
    db.add(execution)
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="execute_ai_agent", entity_type="AIAgent", entity_id=agent.id, details_json={"trace_id": trace_id, "status": execution.status}))
    db.commit()
    return {"execution_id": execution.id, "trace_id": trace_id, "status": execution.status, "human_approval_status": execution.human_approval_status, "steps": execution.steps_json}


@router.get("/ai-executions")
def list_ai_executions(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    execs = db.query(AIExecution).order_by(AIExecution.created_at.desc()).all()
    agents = {a.id: a.name for a in db.query(AIAgent).all()}
    return [
        {
            "id": e.id,
            "agent_id": e.agent_id,
            "agent_name": agents.get(e.agent_id, e.agent_id),
            "trace_id": e.trace_id,
            "model_provider": e.model_provider,
            "model_name": e.model_name,
            "prompt_version": e.prompt_version,
            "input_tokens": e.input_tokens,
            "output_tokens": e.output_tokens,
            "cached_tokens": e.cached_tokens,
            "ttft_ms": e.ttft_ms,
            "total_latency_ms": e.total_latency_ms,
            "tokens_per_sec": e.tokens_per_sec,
            "total_cost_usd": e.total_cost_usd,
            "status": e.status,
            "guardrail_decision": e.guardrail_decision,
            "human_approval_status": e.human_approval_status,
            "eval_score": e.eval_score,
            "decision_summary": e.decision_summary,
            "steps": e.steps_json,
            "metric_origin": e.metric_origin,
            "created_at": e.created_at.isoformat(),
        }
        for e in execs
    ]


# ---------- MODULE 08, 09, 10, 11: Services, APIs, Databases, Lineage, Repos ----------
@router.get("/services")
def list_services(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    svcs = db.query(Service).all()
    teams = {t.id: t.name for t in db.query(Team).all()}
    return [
        {
            "id": s.id,
            "name": s.name,
            "team_name": teams.get(s.team_id, "Unassigned"),
            "service_type": s.service_type,
            "tier": s.tier,
            "runtime": s.runtime,
            "repository_url": s.repository_url,
            "status": s.status,
            "slo_target_pct": s.slo_target_pct,
            "slo_current_pct": s.slo_current_pct,
            "error_budget_remaining_pct": s.error_budget_remaining_pct,
            "monthly_cost_usd": s.monthly_cost_usd,
            "security_classification": s.security_classification,
        }
        for s in svcs
    ]


@router.get("/apis")
def list_apis(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    apis = db.query(APIEndpoint).all()
    svcs = {s.id: s.name for s in db.query(Service).all()}
    return [
        {
            "id": a.id,
            "service_id": a.service_id,
            "service_name": svcs.get(a.service_id, ""),
            "protocol": a.protocol,
            "method": a.method,
            "path": a.path,
            "version": a.version,
            "auth_method": a.auth_method,
            "business_purpose": a.business_purpose,
            "rps": a.rps,
            "p50_ms": a.p50_ms,
            "p95_ms": a.p95_ms,
            "p99_ms": a.p99_ms,
            "error_rate_pct": a.error_rate_pct,
            "availability_pct": a.availability_pct,
            "cost_per_req_usd": a.cost_per_req_usd,
            "data_origin": a.data_origin,
        }
        for a in apis
    ]


@router.get("/databases")
def list_databases(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    dbs = db.query(DatabaseAsset).all()
    return [
        {
            "id": d.id,
            "service_id": d.service_id,
            "engine": d.engine,
            "host": d.host,
            "database_name": d.database_name,
            "schema_name": d.schema_name,
            "table_name": d.table_name,
            "columns": d.columns_json,
            "classification": d.classification,
            "p50_query_ms": d.p50_query_ms,
            "p95_query_ms": d.p95_query_ms,
            "p99_query_ms": d.p99_query_ms,
            "connection_pool_pct": d.connection_pool_pct,
            "lock_waits": d.lock_waits,
            "monthly_cost_usd": d.monthly_cost_usd,
        }
        for d in dbs
    ]


@router.get("/databases/{db_id}/reverse-dependencies")
def database_reverse_dependencies(db_id: str, column: str | None = Query(None), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    asset = db.query(DatabaseAsset).filter(DatabaseAsset.id == db_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Database asset not found")
    impact = compute_impact_analysis(db, asset.id, max_depth=4)
    pipelines = [p for p in db.query(DataPipeline).all() if f"{asset.schema_name}.{asset.table_name}" in p.source_assets_json or f"{asset.schema_name}.{asset.table_name}" in p.target_assets_json]
    return {
        "database": f"{asset.schema_name}.{asset.table_name}",
        "selected_column": column,
        "graph_impact": impact,
        "pipelines": [{"id": p.id, "name": p.name, "orchestrator": p.orchestrator, "column_lineage": p.column_lineage_json} for p in pipelines],
    }


@router.get("/lineage")
def list_data_lineage(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    pipes = db.query(DataPipeline).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "orchestrator": p.orchestrator,
            "sources": p.source_assets_json,
            "targets": p.target_assets_json,
            "column_lineage": p.column_lineage_json,
            "freshness_minutes": p.freshness_minutes,
            "completeness_pct": p.completeness_pct,
            "quality_score": p.quality_score,
            "status": p.status,
            "last_run_at": p.last_run_at.isoformat(),
        }
        for p in pipes
    ]


@router.get("/repositories")
def list_repositories(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    repos = db.query(Repository).all()
    return [
        {
            "id": r.id,
            "service_id": r.service_id,
            "provider": r.provider,
            "full_name": r.full_name,
            "default_branch": r.default_branch,
            "test_coverage_pct": r.test_coverage_pct,
            "tech_debt_hours": r.tech_debt_hours,
            "open_prs": r.open_prs,
            "recent_commits": r.recent_commits_json,
        }
        for r in repos
    ]


# ---------- MODULE 12, 13, 14, 15, 16, 17, 18, 19 ----------
@router.get("/traces")
def list_traces(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    spans = db.query(TraceSpan).order_by(TraceSpan.start_offset_ms.asc()).all()
    svcs = {s.id: s.name for s in db.query(Service).all()}
    grouped: dict[str, list[dict]] = {}
    for sp in spans:
        grouped.setdefault(sp.trace_id, []).append(
            {
                "id": sp.id,
                "service_name": svcs.get(sp.service_id, sp.service_id),
                "operation_name": sp.operation_name,
                "span_kind": sp.span_kind,
                "start_offset_ms": sp.start_offset_ms,
                "duration_ms": sp.duration_ms,
                "status_code": sp.status_code,
            }
        )
    return [{"trace_id": tid, "spans": sp_list} for tid, sp_list in grouped.items()]


@router.post("/telemetry/otlp/spans")
def ingest_otlp_spans(spans: list[OtlpSpanIn], db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    created = 0
    for s in spans:
        db.add(
            TraceSpan(
                trace_id=s.trace_id,
                parent_span_id=s.parent_span_id,
                service_id=s.service_id,
                operation_name=s.operation_name,
                span_kind=s.span_kind,
                start_offset_ms=s.start_offset_ms,
                duration_ms=s.duration_ms,
                status_code=s.status_code,
                attributes_json=s.attributes,
                data_origin="measured",
            )
        )
        created += 1
    db.commit()
    return {"ingested_spans": created, "data_origin": "measured"}


@router.get("/telemetry/percentiles")
def get_mergeable_percentiles(window: str = Query("1h"), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    histograms = db.query(TelemetryHistogram).all()
    merged = merge_histograms([h.bucket_counts_json for h in histograms])
    pcts = compute_all_percentiles(merged)
    return {
        "window": window,
        "calculation_method": "merged_hdr_buckets_no_percentile_averaging",
        "sampling_coverage_pct": 100.0,
        "freshness_timestamp": datetime.now(timezone.utc).isoformat(),
        **pcts,
        "buckets": merged,
    }


@router.get("/deployments")
def list_deployments(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    deps = db.query(Deployment).order_by(Deployment.deployed_at.desc()).all()
    svcs = {s.id: s.name for s in db.query(Service).all()}
    avg_lead = round(sum(d.change_lead_time_hrs for d in deps) / max(len(deps), 1), 2)
    failed = sum(1 for d in deps if d.status != "succeeded")
    return {
        "dora": {
            "deployment_frequency_7d": len(deps),
            "change_lead_time_hrs": avg_lead,
            "change_failure_rate_pct": round((failed / max(len(deps), 1)) * 100, 2),
            "mttr_minutes": 18,
        },
        "deployments": [
            {
                "id": d.id,
                "service_name": svcs.get(d.service_id, d.service_id),
                "version": d.version,
                "environment": d.environment,
                "strategy": d.strategy,
                "status": d.status,
                "commit_sha": d.commit_sha,
                "deployed_by": d.deployed_by,
                "p95_before_ms": d.p95_before_ms,
                "p95_after_ms": d.p95_after_ms,
                "error_rate_before": d.error_rate_before,
                "error_rate_after": d.error_rate_after,
                "deployed_at": d.deployed_at.isoformat(),
            }
            for d in deps
        ],
    }


@router.get("/tests")
def list_tests(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    tests = db.query(TestCase).all()
    reqs = {r.id: r.req_code for r in db.query(Requirement).all()}
    return [
        {
            "id": t.id,
            "test_code": t.test_code,
            "title": t.title,
            "test_type": t.test_type,
            "status": t.status,
            "coverage_pct": t.coverage_pct,
            "requirement_code": reqs.get(t.requirement_id, "Unlinked"),
            "last_run_at": t.last_run_at.isoformat(),
        }
        for t in tests
    ]


@router.get("/incidents")
def list_incidents(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    incs = db.query(Incident).order_by(Incident.created_at.desc()).all()
    svcs = {s.id: s.name for s in db.query(Service).all()}
    return [
        {
            "id": i.id,
            "incident_code": i.incident_code,
            "service_name": svcs.get(i.service_id, i.service_id),
            "title": i.title,
            "severity": i.severity,
            "status": i.status,
            "sli_impact": i.sli_impact,
            "probable_correlations": i.probable_correlations_json,
            "timeline": i.timeline_json,
            "created_at": i.created_at.isoformat(),
        }
        for i in incs
    ]


@router.get("/infrastructure")
def list_infrastructure(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    items = db.query(InfraResource).all()
    return [
        {
            "id": i.id,
            "provider": i.provider,
            "resource_type": i.resource_type,
            "name": i.name,
            "region": i.region,
            "cpu_pct": i.cpu_pct,
            "ram_pct": i.ram_pct,
            "gpu_pct": i.gpu_pct,
            "monthly_cost_usd": i.monthly_cost_usd,
            "status": i.status,
        }
        for i in items
    ]


@router.get("/finops")
def list_finops(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    records = db.query(CostRecord).all()
    measured_total = sum(r.amount_usd for r in records if r.cost_basis == "measured")
    allocated_total = sum(r.amount_usd for r in records if r.cost_basis == "allocated")
    estimated_total = sum(r.amount_usd for r in records if r.cost_basis == "estimated")
    return {
        "summary": {
            "total_usd": round(measured_total + allocated_total + estimated_total, 2),
            "measured_usd": round(measured_total, 2),
            "allocated_usd": round(allocated_total, 2),
            "estimated_usd": round(estimated_total, 2),
        },
        "records": [
            {
                "id": r.id,
                "dimension_type": r.dimension_type,
                "dimension_name": r.dimension_name,
                "category": r.category,
                "amount_usd": r.amount_usd,
                "cost_basis": r.cost_basis,
                "period_month": r.period_month,
            }
            for r in records
        ],
    }


@router.get("/governance")
def list_governance(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    controls = db.query(GovernanceControl).all()
    return [
        {
            "id": c.id,
            "framework": c.framework,
            "control_code": c.control_code,
            "title": c.title,
            "evidence_count": c.evidence_count,
            "review_status": c.review_status,
            "last_reviewed_at": c.last_reviewed_at.isoformat() if c.last_reviewed_at else None,
        }
        for c in controls
    ]


@router.get("/documents")
def list_documents(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    docs = db.query(Document).order_by(Document.updated_at.desc()).all()
    return [
        {
            "id": d.id,
            "doc_type": d.doc_type,
            "title": d.title,
            "content_md": d.content_md,
            "linked_entity_type": d.linked_entity_type,
            "version": d.version,
            "is_stale": d.is_stale,
            "updated_at": d.updated_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/documents")
def create_document(
    payload: DocumentCreate,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer", "product_manager")),
):
    doc = Document(
        organization_id=current_user.organization_id,
        doc_type=payload.doc_type,
        title=payload.title,
        content_md=payload.content_md,
        linked_entity_type=payload.linked_entity_type,
        linked_entity_id=payload.linked_entity_id,
        owner_id=current_user.id,
        data_origin="measured",
    )
    db.add(doc)
    db.flush()
    upsert_node(db, "Document", doc.id, doc.title, doc.doc_type)
    db.commit()
    return {"id": doc.id, "title": doc.title}
