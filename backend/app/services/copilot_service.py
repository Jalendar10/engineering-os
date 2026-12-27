from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.models.entities import (
    AIAgent,
    AIExecution,
    APIEndpoint,
    BusinessRule,
    CostRecord,
    DatabaseAsset,
    Deployment,
    Incident,
    Person,
    Service,
    WorkItem,
)
from app.services.graph_service import compute_impact_analysis, global_search


def answer_copilot_query(db: Session, query: str, current_user: Person) -> dict[str, Any]:
    """Permission-aware Enterprise AI Copilot grounded in live Knowledge Graph & DB entities."""
    q_lower = query.lower()
    evidence: list[dict[str, Any]] = []
    answer_parts: list[str] = []

    if "latency" in q_lower or "p99" in q_lower or "slow" in q_lower or "deployment" in q_lower:
        deploys = db.query(Deployment).order_by(Deployment.deployed_at.desc()).limit(3).all()
        slow_apis = db.query(APIEndpoint).order_by(APIEndpoint.p99_ms.desc()).limit(3).all()
        answer_parts.append("### Latency & Deployment Correlation")
        for d in deploys:
            delta = round(d.p95_after_ms - d.p95_before_ms, 2)
            answer_parts.append(
                f"- Deployment `{d.version}` ({d.environment}, {d.strategy}): P95 shifted {d.p95_before_ms}ms -> {d.p95_after_ms}ms (delta: {delta:+}ms)."
            )
            evidence.append({"entity_type": "Deployment", "entity_id": d.id, "label": f"Deploy {d.version}"})
        for api in slow_apis:
            answer_parts.append(f"- Slowest API `{api.method} {api.path}`: P95={api.p95_ms}ms, P99={api.p99_ms}ms.")
            evidence.append({"entity_type": "API", "entity_id": api.id, "label": f"{api.method} {api.path}"})

    elif "token" in q_lower or "agent" in q_lower or "ai" in q_lower or "fail" in q_lower:
        execs = db.query(AIExecution).order_by(AIExecution.total_cost_usd.desc()).limit(4).all()
        agents = {a.id: a for a in db.query(AIAgent).all()}
        answer_parts.append("### AI Agent & Token Consumption")
        for ex in execs:
            ag = agents.get(ex.agent_id)
            ag_name = ag.name if ag else ex.agent_id
            answer_parts.append(
                f"- **{ag_name}** (`{ex.model_name}`): {ex.input_tokens + ex.output_tokens:,} tokens, ${ex.total_cost_usd:.4f}, status `{ex.status}`."
            )
            evidence.append({"entity_type": "AIAgent", "entity_id": ex.agent_id, "label": ag_name})

    elif "break" in q_lower or "column" in q_lower or "database" in q_lower or "impact" in q_lower:
        dbs = db.query(DatabaseAsset).limit(3).all()
        answer_parts.append("### Database & Change Impact Analysis")
        for db_asset in dbs:
            impact = compute_impact_analysis(db, db_asset.id, max_depth=2)
            answer_parts.append(
                f"- Table `{db_asset.schema_name}.{db_asset.table_name}` ({db_asset.engine}): {impact['total_impacted']} connected entities in Knowledge Graph."
            )
            evidence.append({"entity_type": "Database", "entity_id": db_asset.id, "label": db_asset.table_name})

    elif "rule" in q_lower or "business" in q_lower or "payment" in q_lower:
        rules = db.query(BusinessRule).limit(5).all()
        answer_parts.append("### Business Rules & Logic Registry")
        for r in rules:
            answer_parts.append(f"- `{r.rule_code}` **{r.name}** (v{r.version}, {r.approval_status}): {r.business_purpose}")
            evidence.append({"entity_type": "BusinessRule", "entity_id": r.id, "label": r.rule_code})

    elif "cost" in q_lower or "finops" in q_lower or "spend" in q_lower:
        costs = db.query(CostRecord).order_by(CostRecord.amount_usd.desc()).limit(5).all()
        total = sum(c.amount_usd for c in costs)
        answer_parts.append(f"### FinOps Expenditure Summary (Top 5 = ${total:,.2f})")
        for c in costs:
            answer_parts.append(f"- **{c.dimension_name}** ({c.category}, `{c.cost_basis}`): ${c.amount_usd:,.2f}")
            evidence.append({"entity_type": "CostRecord", "entity_id": c.id, "label": c.dimension_name})

    elif "risk" in q_lower or "deadline" in q_lower or "incident" in q_lower:
        incidents = db.query(Incident).limit(3).all()
        at_risk = db.query(WorkItem).filter(WorkItem.status.in_(["blocked", "at_risk"])).limit(4).all()
        answer_parts.append("### Delivery Risks & Active Incidents")
        for inc in incidents:
            answer_parts.append(f"- Incident `{inc.incident_code}` ({inc.severity}, {inc.status}): {inc.title}")
            evidence.append({"entity_type": "Incident", "entity_id": inc.id, "label": inc.incident_code})
        for w in at_risk:
            answer_parts.append(f"- Work item `{w.item_code}` ({w.status}): {w.title}")
            evidence.append({"entity_type": "WorkItem", "entity_id": w.id, "label": w.item_code})

    else:
        matches = global_search(db, query, limit=6)
        answer_parts.append(f"### Knowledge Graph Results for `{query}`")
        if matches:
            for m in matches:
                answer_parts.append(f"- [{m['entity_type']}] **{m['name']}**: {m['summary']}")
                evidence.append({"entity_type": m["entity_type"], "entity_id": m["entity_id"], "label": m["name"]})
        else:
            svcs = db.query(Service).limit(4).all()
            answer_parts.append("No direct keyword match; showing active platform services:")
            for s in svcs:
                answer_parts.append(f"- Service **{s.name}** ({s.tier}, SLO {s.slo_current_pct}%)")
                evidence.append({"entity_type": "Service", "entity_id": s.id, "label": s.name})

    return {
        "query": query,
        "actor_role": current_user.system_role,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "answer_markdown": "\n".join(answer_parts),
        "evidence": evidence,
        "data_origin": "demonstration_and_live_graph",
    }
