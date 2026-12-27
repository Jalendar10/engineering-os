from datetime import datetime, timezone
from typing import Any
import uuid

CONNECTION_SCOPES = [
    "personal", "organization", "team", "project", "agent",
    "service_account", "environment", "multi_account", "shared", "temporary_delegated",
]

CONNECTION_STATES = [
    "created", "auth_pending", "connected", "healthy", "degraded",
    "rate_limited", "auth_expired", "revoked", "disabled", "failed",
]

PROTOCOLS = [
    "MCP", "REST", "GraphQL", "gRPC", "WebSocket", "Webhook", "SSE",
    "OpenAPI", "Native SDK", "Database Driver", "Message Queue",
    "Event Stream", "A2A", "Browser Automation", "Custom Plugin",
]

DB_ENGINES = [
    "PostgreSQL", "MySQL", "SQL Server", "Oracle", "MongoDB",
    "Redis", "Snowflake", "Databricks", "BigQuery", "Elasticsearch", "pgvector / Qdrant",
]

PROVIDER_TEMPLATES = [
    {"provider": "PostgreSQL", "category": "Database", "protocol": "Database Driver", "default_auth": "IAM / Password"},
    {"provider": "MySQL", "category": "Database", "protocol": "Database Driver", "default_auth": "TLS + Password"},
    {"provider": "Snowflake", "category": "Database", "protocol": "Database Driver", "default_auth": "Key-Pair / OAuth"},
    {"provider": "MongoDB", "category": "Database", "protocol": "Database Driver", "default_auth": "SCRAM / Atlas IAM"},
    {"provider": "Redis", "category": "Database", "protocol": "Database Driver", "default_auth": "ACL Token"},
    {"provider": "BigQuery", "category": "Database", "protocol": "Native SDK", "default_auth": "GCP Service Account"},
    {"provider": "GitHub", "category": "Development", "protocol": "REST", "default_auth": "OAuth 2.0 App"},
    {"provider": "Jira", "category": "Project", "protocol": "REST", "default_auth": "OAuth 2.0"},
    {"provider": "Slack", "category": "Messaging", "protocol": "Webhook", "default_auth": "OAuth 2.0 Bot"},
    {"provider": "Google Drive", "category": "Knowledge", "protocol": "REST", "default_auth": "OAuth 2.0"},
    {"provider": "AWS", "category": "Cloud", "protocol": "Native SDK", "default_auth": "IAM Role (STS)"},
    {"provider": "GCP", "category": "Cloud", "protocol": "Native SDK", "default_auth": "Workload Identity"},
    {"provider": "Azure", "category": "Cloud", "protocol": "Native SDK", "default_auth": "Entra ID"},
    {"provider": "MCP Server", "category": "AI / Tools", "protocol": "MCP", "default_auth": "mTLS + Token"},
]

ACTION_CLASSES = [
    "read", "search", "analyze", "create", "update", "delete",
    "execute", "approve", "deploy", "publish", "send_externally",
]

EVENT_TRIGGERS = [
    "github.push", "github.pr.created", "github.pr.merged", "jira.issue.created",
    "gdrive.file.updated", "email.incoming", "slack.message", "db.schema.changed",
    "data.arrived", "pipeline.failed", "deployment.completed", "infra.alert",
    "ai.eval.failed", "latency.p99.violated", "cost.threshold.violated",
    "schedule.cron", "manual.request",
]

CONNECTIONS_STORE: dict[str, dict[str, Any]] = {
    "conn-github-org": {
        "id": "conn-github-org",
        "name": "GitHub Enterprise (acme-fintech)",
        "provider": "GitHub",
        "protocol": "REST",
        "scope": "organization",
        "environment": "production",
        "auth_method": "OAuth 2.0 App",
        "status": "healthy",
        "allowed_resources": ["acme-fintech/payment-gateway-svc", "acme-fintech/fraud-scoring-agent"],
        "assigned_agents": ["AGT-ARCH-01", "AGT-TEST-03"],
        "vault_secret_ref": "vault://secrets/prod/github-app-token",
        "last_rotated_at": "2026-12-01T10:00:00Z",
        "health": {"p50_ms": 48, "p95_ms": 112, "p99_ms": 185, "success_rate_pct": 99.8, "availability_pct": 99.99},
        "data_origin": "demonstration",
    },
    "conn-pg-ledger": {
        "id": "conn-pg-ledger",
        "name": "PostgreSQL Ledger (Read-Only Metadata)",
        "provider": "PostgreSQL",
        "protocol": "Database Driver",
        "scope": "project",
        "environment": "production",
        "auth_method": "IAM Service Account",
        "status": "healthy",
        "allowed_resources": ["ledger_prod.core.payment_transactions"],
        "assigned_agents": ["AGT-ARCH-01", "AGT-FRAUD-02"],
        "vault_secret_ref": "vault://secrets/prod/pg-readonly-iam",
        "last_rotated_at": "2026-12-15T08:30:00Z",
        "health": {"p50_ms": 4, "p95_ms": 11, "p99_ms": 24, "success_rate_pct": 99.95, "availability_pct": 99.99},
        "data_origin": "demonstration",
    },
    "conn-slack-ops": {
        "id": "conn-slack-ops",
        "name": "Slack Incident Ops",
        "provider": "Slack",
        "protocol": "Webhook",
        "scope": "team",
        "environment": "production",
        "auth_method": "OAuth 2.0 Bot",
        "status": "degraded",
        "allowed_resources": ["#incidents-sev1", "#eng-approvals"],
        "assigned_agents": ["AGT-FRAUD-02"],
        "vault_secret_ref": "vault://secrets/prod/slack-bot-token",
        "last_rotated_at": "2026-11-20T12:00:00Z",
        "health": {"p50_ms": 95, "p95_ms": 410, "p99_ms": 890, "success_rate_pct": 96.4, "availability_pct": 99.1},
        "data_origin": "demonstration",
    },
}

TOOLS_STORE: dict[str, dict[str, Any]] = {
    "tool-gh-pr-list": {
        "id": "tool-gh-pr-list",
        "provider": "GitHub",
        "plugin_id": "com.engineeringos.official.github",
        "connection_id": "conn-github-org",
        "name": "list_pull_requests",
        "description": "List and inspect pull requests and review status for authorized repositories.",
        "version": "1.4.0",
        "action_class": "read",
        "risk": "low",
        "requires_approval": False,
        "required_permissions": ["repository.read"],
        "rate_limit_rpm": 120,
        "timeout_sec": 15,
        "estimated_cost_usd": 0.0001,
        "health": "healthy",
        "is_mcp_published": True,
    },
    "tool-gh-pr-merge": {
        "id": "tool-gh-pr-merge",
        "provider": "GitHub",
        "plugin_id": "com.engineeringos.official.github",
        "connection_id": "conn-github-org",
        "name": "merge_pull_request",
        "description": "Merge an approved pull request into the target branch.",
        "version": "1.4.0",
        "action_class": "deploy",
        "risk": "high",
        "requires_approval": True,
        "required_permissions": ["repository.write", "deploy.approve"],
        "rate_limit_rpm": 10,
        "timeout_sec": 30,
        "estimated_cost_usd": 0.0005,
        "health": "healthy",
        "is_mcp_published": False,
    },
    "tool-pg-schema": {
        "id": "tool-pg-schema",
        "provider": "PostgreSQL",
        "plugin_id": "com.engineeringos.official.postgres",
        "connection_id": "conn-pg-ledger",
        "name": "inspect_table_metadata",
        "description": "Read-only schema, column, and index discovery on authorized PostgreSQL tables.",
        "version": "2.0.1",
        "action_class": "read",
        "risk": "low",
        "requires_approval": False,
        "required_permissions": ["database.metadata.read"],
        "rate_limit_rpm": 300,
        "timeout_sec": 10,
        "estimated_cost_usd": 0.00005,
        "health": "healthy",
        "is_mcp_published": True,
    },
    "tool-slack-post": {
        "id": "tool-slack-post",
        "provider": "Slack",
        "plugin_id": "com.engineeringos.official.slack",
        "connection_id": "conn-slack-ops",
        "name": "send_channel_message",
        "description": "Send incident or approval notification externally to an authorized Slack channel.",
        "version": "1.1.0",
        "action_class": "send_externally",
        "risk": "medium",
        "requires_approval": True,
        "required_permissions": ["notification.send"],
        "rate_limit_rpm": 30,
        "timeout_sec": 10,
        "estimated_cost_usd": 0.0002,
        "health": "degraded",
        "is_mcp_published": False,
    },
}

MCP_SERVERS_STORE: dict[str, dict[str, Any]] = {
    "mcp-github-readonly": {
        "id": "mcp-github-readonly",
        "name": "mcp-github-readonly",
        "deployment": "remote",
        "endpoint": "https://mcp.internal.acme/github",
        "auth_method": "mTLS + OAuth2",
        "status": "healthy",
        "enabled": True,
        "version": "1.4.0",
        "tools": ["list_pull_requests", "get_file_contents"],
        "resources": ["repo://acme-fintech/*"],
        "prompts": ["pr-security-review"],
    },
    "mcp-pgvector": {
        "id": "mcp-pgvector",
        "name": "mcp-pgvector",
        "deployment": "local",
        "endpoint": "stdio://mcp-pgvector-server",
        "auth_method": "IAM Scoped Token",
        "status": "healthy",
        "enabled": True,
        "version": "2.1.0",
        "tools": ["similarity_search", "inspect_table_metadata"],
        "resources": ["pgvector://fraud_vectors/merchant_behavior_vectors"],
        "prompts": ["fraud-pattern-summary"],
    },
}

ORG_POLICIES: dict[str, Any] = {
    "require_gateway_for_all_agents": True,
    "allow_direct_secret_access": False,
    "treat_external_content_as_untrusted": True,
    "require_approval_for_actions": ["delete", "deploy", "publish", "send_externally"],
    "max_trigger_recursion_depth": 3,
    "allowed_protocols": PROTOCOLS,
}

APPROVAL_INBOX: list[dict[str, Any]] = []
GATEWAY_EXECUTIONS: list[dict[str, Any]] = [
    {
        "execution_id": "gw-exec-1001",
        "trace_id": "tr-9f8e7d6c5b4a",
        "agent_id": "AGT-FRAUD-02",
        "connection_id": "conn-pg-ledger",
        "tool_id": "tool-pg-schema",
        "action_class": "read",
        "auth_decision": "allowed",
        "approval_status": "auto_approved",
        "sanitized_input": {"table": "core.payment_transactions"},
        "sanitized_output": {"columns": 5, "pii_fields_redacted": True},
        "duration_ms": 12.4,
        "cost_usd": 0.00005,
        "status": "succeeded",
        "timestamp": "2026-12-26T20:10:00Z",
    }
]

TRIGGER_RULES: list[dict[str, Any]] = [
    {
        "id": "trg-1",
        "name": "P99 Latency Spike -> Incident Analysis Agent",
        "event_type": "latency.p99.violated",
        "target_agent": "AGT-FRAUD-02",
        "deduplicate_window_sec": 300,
        "treat_payload_as_untrusted": True,
        "enabled": True,
    },
    {
        "id": "trg-2",
        "name": "PR Created -> Testing & QA Agent",
        "event_type": "github.pr.created",
        "target_agent": "AGT-TEST-03",
        "deduplicate_window_sec": 60,
        "treat_payload_as_untrusted": True,
        "enabled": True,
    },
]


def redact_sensitive(data: dict[str, Any]) -> dict[str, Any]:
    redacted = {}
    for k, v in data.items():
        kl = k.lower()
        if any(s in kl for s in ("token", "secret", "password", "key", "ssn", "card")):
            redacted[k] = "***REDACTED***"
        else:
            redacted[k] = v
    return redacted


def invoke_tool_via_gateway(
    agent_id: str,
    tool_id: str,
    inputs: dict[str, Any],
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    tool = TOOLS_STORE.get(tool_id)
    if not tool:
        return {"status": "error", "reason": "Tool not found in registry"}
    conn = CONNECTIONS_STORE.get(tool["connection_id"])
    if not conn or conn["status"] in ("revoked", "disabled", "failed"):
        return {"status": "blocked", "reason": f"Connection '{tool['connection_id']}' is {conn['status'] if conn else 'missing'}"}

    if agent_id not in conn["assigned_agents"]:
        return {"status": "denied", "reason": f"Agent '{agent_id}' is not assigned to connection '{conn['name']}'"}

    if idempotency_key and any(e.get("idempotency_key") == idempotency_key for e in GATEWAY_EXECUTIONS):
        return {"status": "deduplicated", "idempotency_key": idempotency_key}

    sanitized_in = redact_sensitive(inputs)
    needs_approval = tool["requires_approval"] or tool["action_class"] in ORG_POLICIES["require_approval_for_actions"]
    exec_id = f"gw-exec-{uuid.uuid4().hex[:6]}"
    trace_id = f"tr-{uuid.uuid4().hex[:10]}"

    record = {
        "execution_id": exec_id,
        "trace_id": trace_id,
        "agent_id": agent_id,
        "connection_id": conn["id"],
        "tool_id": tool_id,
        "action_class": tool["action_class"],
        "auth_decision": "allowed_pending_approval" if needs_approval else "allowed",
        "approval_status": "pending" if needs_approval else "auto_approved",
        "sanitized_input": sanitized_in,
        "sanitized_output": {"pending": True} if needs_approval else {"ok": True, "secret_injected_in_gateway": True},
        "duration_ms": 18.2,
        "cost_usd": tool["estimated_cost_usd"],
        "status": "awaiting_approval" if needs_approval else "succeeded",
        "idempotency_key": idempotency_key,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    GATEWAY_EXECUTIONS.insert(0, record)

    if needs_approval:
        APPROVAL_INBOX.insert(0, {
            "approval_id": f"apr-{uuid.uuid4().hex[:6]}",
            "execution_id": exec_id,
            "agent_id": agent_id,
            "tool_name": tool["name"],
            "action_class": tool["action_class"],
            "risk": tool["risk"],
            "sanitized_input": sanitized_in,
            "status": "pending",
            "created_at": record["timestamp"],
        })

    return record
