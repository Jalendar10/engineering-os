from dataclasses import dataclass, field
from typing import Any, Callable


@dataclass
class PluginContext:
    plugin_id: str
    tenant_id: str
    granted_permissions: list[str]
    limits: dict[str, Any] = field(default_factory=lambda: {"timeout_sec": 30, "max_memory_mb": 256})

    def require_permission(self, perm: str) -> None:
        if perm not in self.granted_permissions:
            raise PermissionError(f"Plugin '{self.plugin_id}' lacks required permission '{perm}'")


class EngineeringOSPlugin:
    def __init__(self, plugin_id: str, version: str):
        self.plugin_id = plugin_id
        self.version = version
        self._handlers: dict[str, Callable[[PluginContext, dict[str, Any]], Any]] = {}

    def on_event(self, event_name: str):
        def decorator(fn: Callable[[PluginContext, dict[str, Any]], Any]):
            self._handlers[event_name] = fn
            return fn
        return decorator

    def dispatch(self, ctx: PluginContext, event_name: str, payload: dict[str, Any]) -> Any:
        handler = self._handlers.get(event_name)
        if not handler:
            return {"status": "ignored", "event": event_name}
        return handler(ctx, payload)
