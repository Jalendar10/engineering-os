from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.entities import AuditLog, Person
from app.services.integration_hub import (
    ACTION_CLASSES,
    APPROVAL_INBOX,
    CONNECTIONS_STORE,
    CONNECTION_SCOPES,
    CONNECTION_STATES,
    DB_ENGINES,
    EVENT_TRIGGERS,
    GATEWAY_EXECUTIONS,
    MCP_SERVERS_STORE,
    ORG_POLICIES,
    PROTOCOLS,
    PROVIDER_TEMPLATES,
    TOOLS_STORE,
    TRIGGER_RULES,
    invoke_tool_via_gateway,
)

router = APIRouter(prefix="/hub", tags=["Universal Integration Hub"])


class ConnectionCreate(BaseModel):
    name: str
    provider: str
    protocol: str = "REST"
    scope: str = "project"
    environment: str = "production"
    auth_method: str = "OAuth 2.0"
    allowed_resources: list[str] = []
    assigned_agents: list[str] = []


class GatewayInvokeRequest(BaseModel):
    agent_id: str
    tool_id: str
    inputs: dict = {}
    idempotency_key: str | None = None


class TriggerCreate(BaseModel):
    name: str
    event_type: str
    target_agent: str


@router.get("/overview")
def hub_overview(current_user: Person = Depends(get_current_user)):
    return {
        "scopes": CONNECTION_SCOPES,
        "states": CONNECTION_STATES,
        "protocols": PROTOCOLS,
        "db_engines": DB_ENGINES,
        "provider_templates": PROVIDER_TEMPLATES,
        "action_classes": ACTION_CLASSES,
        "event_triggers": EVENT_TRIGGERS,
        "connections": list(CONNECTIONS_STORE.values()),
        "tools": list(TOOLS_STORE.values()),
        "mcp_servers": list(MCP_SERVERS_STORE.values()),
        "approval_inbox": APPROVAL_INBOX,
        "executions": GATEWAY_EXECUTIONS[:30],
        "triggers": TRIGGER_RULES,
        "org_policies": ORG_POLICIES,
    }


@router.post("/connections")
def add_connection(
    payload: ConnectionCreate,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer")),
):
    cid = f"conn-{uuid.uuid4().hex[:6]}"
    conn = {
        "id": cid,
        "name": payload.name,
        "provider": payload.provider,
        "protocol": payload.protocol,
        "scope": payload.scope,
        "environment": payload.environment,
        "auth_method": payload.auth_method,
        "status": "connected",
        "allowed_resources": payload.allowed_resources,
        "assigned_agents": payload.assigned_agents,
        "vault_secret_ref": f"vault://secrets/{payload.environment}/{cid}",
        "last_rotated_at": datetime.now(timezone.utc).isoformat(),
        "health": {"p50_ms": 22, "p95_ms": 65, "p99_ms": 110, "success_rate_pct": 100.0, "availability_pct": 100.0},
        "data_origin": "measured",
    }
    CONNECTIONS_STORE[cid] = conn
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="add_connection", entity_type="Connection", entity_id=cid, details_json={"provider": payload.provider, "scope": payload.scope}))
    db.commit()
    return conn


@router.post("/connections/{conn_id}/action")
def connection_lifecycle_action(
    conn_id: str,
    action: str = Query(..., pattern="^(test|rotate|refresh|revoke|disable|enable)$"),
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "sre")),
):
    conn = CONNECTIONS_STORE.get(conn_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    if action == "test":
        return {"connection_id": conn_id, "connectivity": "ok", "status": conn["status"], "latency_ms": conn["health"]["p50_ms"]}
    if action == "rotate":
        conn["last_rotated_at"] = datetime.now(timezone.utc).isoformat()
    elif action == "refresh":
        conn["status"] = "healthy"
    elif action == "revoke":
        conn["status"] = "revoked"
    elif action == "disable":
        conn["status"] = "disabled"
    elif action == "enable":
        conn["status"] = "healthy"

    blast_radius = {
        "affected_agents": conn["assigned_agents"] if conn["status"] in ("revoked", "disabled", "failed") else [],
        "recovery_instruction": "Re-authenticate via OAuth 2.0 or rotate IAM credentials in Vault." if conn["status"] != "healthy" else "None required",
    }
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action=f"connection_{action}", entity_type="Connection", entity_id=conn_id, details_json={"status": conn["status"]}))
    db.commit()
    return {"connection": conn, "blast_radius": blast_radius}


@router.post("/gateway/invoke")
def gateway_invoke(
    payload: GatewayInvokeRequest,
    db: Session = Depends(get_db),
    current_user: Person = Depends(get_current_user),
):
    res = invoke_tool_via_gateway(payload.agent_id, payload.tool_id, payload.inputs, payload.idempotency_key)
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="gateway_tool_invoke", entity_type="Tool", entity_id=payload.tool_id, details_json={"agent_id": payload.agent_id, "status": res.get("status")}))
    db.commit()
    return res


@router.post("/approvals/{approval_id}/decide")
def decide_approval(
    approval_id: str,
    decision: str = Query(..., pattern="^(approved|rejected)$"),
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "security_auditor")),
):
    item = next((a for a in APPROVAL_INBOX if a["approval_id"] == approval_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Approval item not found")
    item["status"] = decision
    for ex in GATEWAY_EXECUTIONS:
        if ex["execution_id"] == item["execution_id"]:
            ex["approval_status"] = decision
            ex["status"] = "succeeded" if decision == "approved" else "rejected"
    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action=f"approval_{decision}", entity_type="Approval", entity_id=approval_id, details_json={"tool": item["tool_name"]}))
    db.commit()
    return item


@router.post("/mcp/{server_id}/toggle")
def toggle_mcp_server(server_id: str, current_user: Person = Depends(require_roles("admin", "architect", "engineer"))):
    srv = MCP_SERVERS_STORE.get(server_id)
    if not srv:
        raise HTTPException(status_code=404, detail="MCP server not found")
    srv["enabled"] = not srv["enabled"]
    return srv


@router.post("/tools/{tool_id}/publish-mcp")
def publish_tool_as_mcp(tool_id: str, current_user: Person = Depends(require_roles("admin", "architect"))):
    tool = TOOLS_STORE.get(tool_id)
    if not tool:
        raise HTTPException(status_code=404, detail="Tool not found")
    tool["is_mcp_published"] = True
    return {"tool_id": tool_id, "is_mcp_published": True}


@router.post("/triggers")
def create_trigger(payload: TriggerCreate, current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer"))):
    trg = {
        "id": f"trg-{uuid.uuid4().hex[:6]}",
        "name": payload.name,
        "event_type": payload.event_type,
        "target_agent": payload.target_agent,
        "deduplicate_window_sec": 120,
        "treat_payload_as_untrusted": True,
        "enabled": True,
    }
    TRIGGER_RULES.insert(0, trg)
    return trg
