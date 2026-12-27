from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.entities import AuditLog, Person
from app.services.plugin_engine import (
    EVENT_BUS_LOG,
    EVENT_BUS_TOPICS,
    PLUGIN_STORE,
    PLUGIN_TYPES,
    ai_build_plugin,
    build_universal_connector,
    emit_plugin_event,
)

router = APIRouter(prefix="/plugins", tags=["Plugin Ecosystem"])


class AIPluginPrompt(BaseModel):
    prompt: str


class ConnectorBuildRequest(BaseModel):
    name: str
    protocol: str = "REST / OpenAPI"
    endpoint: str = "https://api.example.com/openapi.json"
    adapter: str = "none"


class EventEmitRequest(BaseModel):
    topic: str
    payload: dict = {}


@router.get("/catalog")
def list_plugins(
    registry: str | None = Query(None),
    plugin_type: str | None = Query(None),
    q: str | None = Query(None),
    current_user: Person = Depends(get_current_user),
):
    items = list(PLUGIN_STORE.values())
    if registry:
        items = [p for p in items if p["registry"] == registry]
    if plugin_type:
        items = [p for p in items if p["plugin_type"] == plugin_type]
    if q:
        ql = q.lower()
        items = [p for p in items if ql in p["name"].lower() or ql in p["description"].lower()]
    return {"plugin_types": PLUGIN_TYPES, "event_topics": EVENT_BUS_TOPICS, "plugins": items}


@router.post("/{plugin_id}/lifecycle")
def plugin_lifecycle(
    plugin_id: str,
    action: str = Query(..., pattern="^(install|enable|disable|uninstall|rollback|emergency_disable)$"),
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer")),
):
    plugin = PLUGIN_STORE.get(plugin_id)
    if not plugin:
        raise HTTPException(status_code=404, detail="Plugin not found")

    if action == "install":
        plugin["installed"] = True
        plugin["enabled"] = True
    elif action == "enable":
        plugin["installed"] = True
        plugin["enabled"] = True
        plugin["circuit_breaker"] = "closed"
    elif action in ("disable", "emergency_disable"):
        plugin["enabled"] = False
        if action == "emergency_disable":
            plugin["circuit_breaker"] = "open"
    elif action == "uninstall":
        plugin["installed"] = False
        plugin["enabled"] = False
    elif action == "rollback":
        plugin["version"], plugin["previous_version"] = plugin["previous_version"], plugin["version"]

    db.add(
        AuditLog(
            organization_id=current_user.organization_id,
            actor_id=current_user.id,
            actor_email=current_user.email,
            action=f"plugin_{action}",
            entity_type="Plugin",
            entity_id=plugin_id,
            details_json={"version": plugin["version"], "enabled": plugin["enabled"]},
        )
    )
    db.commit()
    return plugin


@router.post("/ai-builder")
def build_plugin_with_ai(
    payload: AIPluginPrompt,
    db: Session = Depends(get_db),
    current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer")),
):
    result = ai_build_plugin(payload.prompt)
    db.add(
        AuditLog(
            organization_id=current_user.organization_id,
            actor_id=current_user.id,
            actor_email=current_user.email,
            action="ai_build_plugin",
            entity_type="Plugin",
            entity_id=result["plugin"]["id"],
            details_json={"permissions": result["plugin"]["permissions"]},
        )
    )
    db.commit()
    return result


@router.post("/connector-builder")
def build_connector(payload: ConnectorBuildRequest, current_user: Person = Depends(get_current_user)):
    return build_universal_connector(payload.protocol, payload.name, payload.endpoint, payload.adapter)


@router.get("/events")
def get_event_bus_log(current_user: Person = Depends(get_current_user)):
    return {"topics": EVENT_BUS_TOPICS, "recent_events": EVENT_BUS_LOG}


@router.post("/events/emit")
def emit_event(payload: EventEmitRequest, current_user: Person = Depends(get_current_user)):
    return emit_plugin_event(payload.topic, payload.payload, source_plugin="studio_ui")
