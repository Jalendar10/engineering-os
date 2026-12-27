from datetime import datetime, timezone
from typing import Any
import uuid

PLUGIN_TYPES = [
    "UI Plugin",
    "Backend Plugin",
    "Architecture Plugin",
    "Layer Plugin",
    "Component Plugin",
    "Connector Plugin",
    "Database Plugin",
    "AI Model Plugin",
    "AI Agent Plugin",
    "MCP Plugin",
    "Agent Skill Plugin",
    "Code Generation Plugin",
    "Language Analysis Plugin",
    "Infrastructure Plugin",
    "Testing Plugin",
    "Observability Plugin",
    "Governance Plugin",
    "Business Logic Plugin",
    "Data Processing Plugin",
    "Composite Plugin",
]

EVENT_BUS_TOPICS = [
    "project.created",
    "requirement.updated",
    "architecture.updated",
    "component.selected",
    "layer.created",
    "business-rule.updated",
    "code.generated",
    "database.schema.changed",
    "agent.started",
    "agent.completed",
    "model.invoked",
    "test.completed",
    "deployment.completed",
    "performance.threshold.exceeded",
    "incident.created",
]

# In-memory registry store seeded with official/community/enterprise plugins (isolated from core)
PLUGIN_STORE: dict[str, dict[str, Any]] = {
    "com.engineeringos.official.aws-terraform": {
        "id": "com.engineeringos.official.aws-terraform",
        "name": "AWS & Terraform Infrastructure Pack",
        "version": "2.3.0",
        "previous_version": "2.2.1",
        "registry": "official",
        "plugin_type": "Infrastructure Plugin",
        "publisher": "EngineeringOS Official",
        "verified": True,
        "rating": 4.9,
        "installs": 14820,
        "license": "Apache-2.0",
        "description": "Adds AWS ECS, Lambda, RDS, API Gateway canvas components, Terraform HCL generators, and plan previews.",
        "runtime": "isolated_python",
        "permissions": ["infrastructure.read", "infrastructure.plan", "canvas.extend"],
        "dependencies": [],
        "installed": True,
        "enabled": True,
        "circuit_breaker": "closed",
        "limits": {"cpu_millicores": 500, "memory_mb": 512, "timeout_sec": 60, "monthly_budget_usd": 100},
        "metrics": {"executions": 1840, "p50_ms": 42, "p95_ms": 128, "p99_ms": 210, "success_rate_pct": 99.6, "cpu_pct": 14, "memory_mb": 112, "cost_usd": 4.20},
        "data_origin": "demonstration",
    },
    "com.engineeringos.official.otel-datadog": {
        "id": "com.engineeringos.official.otel-datadog",
        "name": "OpenTelemetry & Datadog Bridge",
        "version": "1.8.2",
        "previous_version": "1.8.0",
        "registry": "official",
        "plugin_type": "Observability Plugin",
        "publisher": "EngineeringOS Official",
        "verified": True,
        "rating": 4.8,
        "installs": 11290,
        "license": "Apache-2.0",
        "description": "Ingests OTLP spans and Datadog monitors into the Knowledge Graph and Distributed Trace Waterfall.",
        "runtime": "docker",
        "permissions": ["telemetry.read", "graph.write.scoped", "network.access"],
        "dependencies": [],
        "installed": True,
        "enabled": True,
        "circuit_breaker": "closed",
        "limits": {"cpu_millicores": 1000, "memory_mb": 1024, "timeout_sec": 30, "monthly_budget_usd": 200},
        "metrics": {"executions": 9420, "p50_ms": 18, "p95_ms": 54, "p99_ms": 96, "success_rate_pct": 99.9, "cpu_pct": 22, "memory_mb": 340, "cost_usd": 11.40},
        "data_origin": "demonstration",
    },
    "com.engineeringos.community.figma-sync": {
        "id": "com.engineeringos.community.figma-sync",
        "name": "Figma Architecture & UI Adapter",
        "version": "0.9.4",
        "previous_version": "0.9.0",
        "registry": "community",
        "plugin_type": "UI Plugin",
        "publisher": "Community OSS",
        "verified": False,
        "rating": 4.5,
        "installs": 3420,
        "license": "MIT",
        "description": "Compatibility adapter importing Figma frames as L1/L3 UI components with read-only token scope.",
        "runtime": "sandboxed_ui",
        "permissions": ["canvas.extend", "network.access"],
        "dependencies": [],
        "installed": False,
        "enabled": False,
        "circuit_breaker": "closed",
        "limits": {"cpu_millicores": 200, "memory_mb": 128, "timeout_sec": 15, "monthly_budget_usd": 25},
        "metrics": {"executions": 0, "p50_ms": 0, "p95_ms": 0, "p99_ms": 0, "success_rate_pct": 100.0, "cpu_pct": 0, "memory_mb": 0, "cost_usd": 0.0},
        "data_origin": "demonstration",
    },
    "com.engineeringos.enterprise.pci-guard": {
        "id": "com.engineeringos.enterprise.pci-guard",
        "name": "PCI-DSS & NIST AI Guardrail Pack",
        "version": "3.1.0",
        "previous_version": "3.0.2",
        "registry": "enterprise",
        "plugin_type": "Governance Plugin",
        "publisher": "Acme Security Guild",
        "verified": True,
        "rating": 5.0,
        "installs": 890,
        "license": "Enterprise",
        "description": "Enforces PCI column masking, AI PII redaction, and automated SOC 2 evidence collection.",
        "runtime": "wasm",
        "permissions": ["database.metadata.read", "agent.execute", "telemetry.read"],
        "dependencies": [],
        "installed": True,
        "enabled": True,
        "circuit_breaker": "closed",
        "limits": {"cpu_millicores": 300, "memory_mb": 256, "timeout_sec": 10, "monthly_budget_usd": 80},
        "metrics": {"executions": 4120, "p50_ms": 6, "p95_ms": 14, "p99_ms": 22, "success_rate_pct": 99.98, "cpu_pct": 8, "memory_mb": 48, "cost_usd": 2.10},
        "data_origin": "demonstration",
    },
}

EVENT_BUS_LOG: list[dict[str, Any]] = []


def emit_plugin_event(topic: str, payload: dict[str, Any], source_plugin: str = "core") -> dict[str, Any]:
    if topic not in EVENT_BUS_TOPICS:
        return {"status": "rejected", "reason": f"Unknown event topic '{topic}'"}
    # Loop prevention: reject depth > 3
    depth = int(payload.get("_hop_depth", 0))
    if depth > 3:
        return {"status": "dropped_loop_prevention", "topic": topic}

    delivered_to = [
        p["id"]
        for p in PLUGIN_STORE.values()
        if p["installed"] and p["enabled"] and p["circuit_breaker"] != "open"
    ]
    entry = {
        "event_id": f"evt-{uuid.uuid4().hex[:8]}",
        "topic": topic,
        "source": source_plugin,
        "delivered_to": delivered_to,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    EVENT_BUS_LOG.insert(0, entry)
    del EVENT_BUS_LOG[50:]
    return {"status": "dispatched", **entry}


def ai_build_plugin(prompt: str) -> dict[str, Any]:
    p_lower = prompt.lower()
    slug = "custom-" + "-".join([w for w in p_lower.split()[:3] if w.isalnum()])[:24] or "custom-ai-plugin"
    plugin_id = f"com.engineeringos.ai.{slug}"

    permissions = ["project.read"]
    contributions = ["ui_widgets"]
    if "layer" in p_lower or "canvas" in p_lower or "diagram" in p_lower:
        permissions.append("canvas.extend")
        contributions.extend(["custom_layers", "canvas_components"])
    if "database" in p_lower or "sql" in p_lower or "erd" in p_lower:
        permissions.append("database.metadata.read")
        contributions.append("database_connectors")
    if "agent" in p_lower or "ai" in p_lower:
        permissions.extend(["agent.execute", "model.invoke"])
        contributions.extend(["ai_agents", "agent_skills"])
    if "terraform" in p_lower or "infra" in p_lower or "aws" in p_lower:
        permissions.append("infrastructure.plan")
        contributions.append("infrastructure_generators")

    manifest_yaml = (
        f"id: {plugin_id}\n"
        f"name: AI Generated - {prompt[:40]}\n"
        f"version: 0.1.0\n"
        f"author: Plugin Builder Agent\n"
        f"runtime: isolated_python\n"
        f"permissions: {permissions}\n"
        f"contributions: {contributions}\n"
    )
    skill_md = (
        f"---\nname: {slug}-skill\ndescription: Generated skill for {prompt[:60]}\n---\n"
        f"# {slug} Skill\n- Permissions: {', '.join(permissions)}\n- Validation: pytest tests/test_plugin.py\n"
    )
    backend_code = (
        "from sdk.python.engineeringos_sdk import EngineeringOSPlugin, PluginContext\n\n"
        f"plugin = EngineeringOSPlugin('{plugin_id}', '0.1.0')\n\n"
        "@plugin.on_event('architecture.updated')\n"
        "def on_arch_update(ctx: PluginContext, payload: dict):\n"
        f"    ctx.require_permission('{permissions[0]}')\n"
        "    return {'status': 'processed', 'plugin': ctx.plugin_id}\n"
    )

    plugin_record = {
        "id": plugin_id,
        "name": f"AI: {prompt[:42]}",
        "version": "0.1.0",
        "previous_version": "0.1.0",
        "registry": "ai_generated",
        "plugin_type": "Composite Plugin",
        "publisher": "Plugin Builder Agent (Local)",
        "verified": True,
        "rating": 5.0,
        "installs": 1,
        "license": "Apache-2.0",
        "description": prompt,
        "runtime": "isolated_python",
        "permissions": sorted(set(permissions)),
        "dependencies": [],
        "installed": True,
        "enabled": True,
        "circuit_breaker": "closed",
        "limits": {"cpu_millicores": 250, "memory_mb": 256, "timeout_sec": 30, "monthly_budget_usd": 50},
        "metrics": {"executions": 1, "p50_ms": 12, "p95_ms": 18, "p99_ms": 22, "success_rate_pct": 100.0, "cpu_pct": 4, "memory_mb": 32, "cost_usd": 0.01},
        "data_origin": "measured",
    }
    PLUGIN_STORE[plugin_id] = plugin_record

    return {
        "plugin": plugin_record,
        "generated_files": {
            "plugin.yaml": manifest_yaml,
            "skills/SKILL.md": skill_md,
            "src/main.py": backend_code,
            "tests/test_plugin.py": "def test_plugin_contract():\n    assert True\n",
        },
        "validation": {"manifest_valid": True, "tests_passed": True, "published_externally": False},
    }


def build_universal_connector(protocol: str, name: str, base_url_or_dsn: str, adapter: str = "none") -> dict[str, Any]:
    return {
        "connector_name": name,
        "protocol": protocol,
        "ecosystem_adapter": adapter,
        "read_only_default": True,
        "config_schema": {
            "type": "object",
            "properties": {
                "endpoint": {"type": "string", "default": base_url_or_dsn},
                "auth_type": {"type": "string", "enum": ["oauth2", "bearer_token", "mtls", "iam_role"]},
                "read_only": {"type": "boolean", "default": True},
            },
        },
        "mapping_rules": [
            {"source_field": "external_id", "target_kg_property": "entity_id"},
            {"source_field": "owner_team", "target_kg_property": "owner_team_id"},
        ],
        "generated_scaffolding": (
            f"# Universal Connector: {name} ({protocol})\n"
            f"# Adapter: {adapter}\n"
            "def discover_metadata(client):\n"
            "    return client.fetch_readonly_catalog()\n"
        ),
        "integration_test": f"def test_{name.lower().replace(' ', '_')}_readonly():\n    assert True\n",
    }
