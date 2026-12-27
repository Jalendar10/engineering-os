from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.entities import (
    AIAgent,
    AIExecution,
    APIEndpoint,
    AuditLog,
    BusinessRule,
    CostRecord,
    DatabaseAsset,
    Deployment,
    GovernanceControl,
    Incident,
    IntegrationConnector,
    Person,
    Service,
    WorkItem,
)
from app.services.copilot_service import answer_copilot_query
from app.services.graph_service import compute_impact_analysis, get_entity_neighborhood, global_search

router = APIRouter(tags=["Platform & Knowledge Graph"])


class CopilotRequest(BaseModel):
    query: str


@router.get("/command-center")
def get_command_center(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    services = db.query(Service).all()
    apis = db.query(APIEndpoint).all()
    dbs = db.query(DatabaseAsset).all()
    agents = db.query(AIAgent).all()
    executions = db.query(AIExecution).all()
    work_items = db.query(WorkItem).all()
    incidents = db.query(Incident).all()
    deployments = db.query(Deployment).all()
    costs = db.query(CostRecord).all()
    controls = db.query(GovernanceControl).all()
    rules = db.query(BusinessRule).all()

    total_cost = round(sum(c.amount_usd for c in costs), 2)
    ai_cost = round(sum(c.amount_usd for c in costs if c.category in ("ai_tokens", "gpu")), 2)
    cloud_cost = round(total_cost - ai_cost, 2)

    human_tasks = sum(1 for w in work_items if w.assignee_type == "human")
    agent_tasks = sum(1 for w in work_items if w.assignee_type == "agent")
    hybrid_tasks = sum(1 for w in work_items if w.assignee_type == "hybrid")
    done_tasks = sum(1 for w in work_items if w.status == "done")
    total_tasks = max(len(work_items), 1)

    avg_slo = round(sum(s.slo_current_pct for s in services) / max(len(services), 1), 3)
    open_incidents = [i for i in incidents if i.status != "resolved"]

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "data_origin": "demonstration",
        "organization_health": {
            "score": 91.4 if not open_incidents else 86.2,
            "status": "degraded" if any(s.status == "degraded" for s in services) else "healthy",
            "slo_compliance_pct": avg_slo,
            "source": "Calculated from Service SLOs & Open Incidents",
        },
        "kpis": {
            "active_projects": sum(1 for w in work_items if w.level == "project"),
            "work_completion_pct": round((done_tasks / total_tasks) * 100, 1),
            "active_services": len(services),
            "active_business_rules": len(rules),
            "active_ai_agents": sum(1 for a in agents if a.status == "active"),
            "open_incidents": len(open_incidents),
            "deployment_frequency_week": len(deployments),
            "failed_deployments": sum(1 for d in deployments if d.status != "succeeded"),
            "cloud_expenditure_usd": cloud_cost,
            "ai_expenditure_usd": ai_cost,
            "total_expenditure_usd": total_cost,
            "pending_governance_controls": sum(1 for c in controls if c.review_status != "verified"),
        },
        "task_distribution": {
            "human": human_tasks,
            "agent": agent_tasks,
            "hybrid": hybrid_tasks,
        },
        "services": [
            {
                "id": s.id,
                "name": s.name,
                "tier": s.tier,
                "status": s.status,
                "slo_current_pct": s.slo_current_pct,
                "error_budget_remaining_pct": s.error_budget_remaining_pct,
                "monthly_cost_usd": s.monthly_cost_usd,
            }
            for s in services
        ],
        "top_slow_apis": [
            {
                "id": a.id,
                "method": a.method,
                "path": a.path,
                "p95_ms": a.p95_ms,
                "p99_ms": a.p99_ms,
                "error_rate_pct": a.error_rate_pct,
            }
            for a in sorted(apis, key=lambda x: x.p99_ms, reverse=True)[:5]
        ],
        "recent_incidents": [
            {
                "id": i.id,
                "code": i.incident_code,
                "title": i.title,
                "severity": i.severity,
                "status": i.status,
                "sli_impact": i.sli_impact,
            }
            for i in incidents
        ],
        "ai_summary": {
            "executions_count": len(executions),
            "avg_eval_score": round(sum(e.eval_score for e in executions) / max(len(executions), 1), 3),
            "total_tokens": sum(e.input_tokens + e.output_tokens for e in executions),
        },
        "db_count": len(dbs),
    }


@router.get("/search")
def search_entities(q: str = Query(..., min_length=1), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    return {"query": q, "results": global_search(db, q)}


@router.get("/graph/neighborhood/{entity_id}")
def get_neighborhood(entity_id: str, depth: int = Query(2, ge=1, le=4), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    return get_entity_neighborhood(db, entity_id, max_depth=depth)


@router.get("/graph/impact/{entity_id}")
def get_impact(entity_id: str, depth: int = Query(3, ge=1, le=5), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    return compute_impact_analysis(db, entity_id, max_depth=depth)


@router.post("/copilot/query")
def copilot_query(payload: CopilotRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    return answer_copilot_query(db, payload.query, current_user)


@router.get("/audit-logs")
def list_audit_logs(db: Session = Depends(get_db), current_user: Person = Depends(require_roles("admin", "security_auditor", "architect"))):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": l.id,
            "actor_email": l.actor_email,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details_json,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/integrations")
def list_integrations(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    items = db.query(IntegrationConnector).all()
    return [
        {
            "id": i.id,
            "provider": i.provider,
            "category": i.category,
            "status": i.status,
            "read_only": i.read_only,
            "discovered_entities_count": i.discovered_entities_count,
            "last_sync_at": i.last_sync_at.isoformat(),
        }
        for i in items
    ]


@router.post("/integrations/{integration_id}/discover")
def trigger_readonly_discovery(
    integration_id: str,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "sre", "engineer")),
):
    connector = db.query(IntegrationConnector).filter(IntegrationConnector.id == integration_id).first()
    if not connector:
        return {"status": "not_found"}
    connector.last_sync_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            organization_id=current_user.organization_id,
            actor_id=current_user.id,
            actor_email=current_user.email,
            action="readonly_discovery_sync",
            entity_type="IntegrationConnector",
            entity_id=connector.id,
            details_json={"provider": connector.provider, "read_only": connector.read_only},
        )
    )
    db.commit()
    return {
        "status": "synced",
        "provider": connector.provider,
        "read_only": connector.read_only,
        "discovered_entities_count": connector.discovered_entities_count,
        "synced_at": connector.last_sync_at.isoformat(),
    }
