from datetime import datetime, timezone
from typing import Any

DEFAULT_LAYERS: list[dict[str, Any]] = [
    {"id": "L1", "name": "L1 Business", "visible": True, "locked": False, "group": "Strategy", "order": 1},
    {"id": "L2", "name": "L2 System Architecture", "visible": True, "locked": False, "group": "Architecture", "order": 2},
    {"id": "L3", "name": "L3 Application Components", "visible": True, "locked": False, "group": "Architecture", "order": 3},
    {"id": "L4", "name": "L4 Source Code Logic", "visible": False, "locked": False, "group": "Engineering", "order": 4},
    {"id": "L5", "name": "L5 Database and ERD", "visible": True, "locked": False, "group": "Data", "order": 5},
    {"id": "L6", "name": "L6 Data Flow and Lineage", "visible": False, "locked": False, "group": "Data", "order": 6},
    {"id": "L7", "name": "L7 AI System", "visible": True, "locked": False, "group": "AI", "order": 7},
    {"id": "L8", "name": "L8 Agent Workflows", "visible": False, "locked": False, "group": "AI", "order": 8},
    {"id": "L9", "name": "L9 Cloud Infrastructure", "visible": True, "locked": False, "group": "Infrastructure", "order": 9},
    {"id": "L10", "name": "L10 Security and Permissions", "visible": False, "locked": False, "group": "Governance", "order": 10},
    {"id": "L11", "name": "L11 Testing", "visible": False, "locked": False, "group": "Quality", "order": 11},
    {"id": "L12", "name": "L12 Performance", "visible": False, "locked": False, "group": "Operations", "order": 12},
    {"id": "L13", "name": "L13 Production Operations", "visible": False, "locked": False, "group": "Operations", "order": 13},
    {"id": "L14", "name": "L14 People and Ownership", "visible": False, "locked": False, "group": "Organization", "order": 14},
    {"id": "L15", "name": "L15 Cost and Financial Intelligence", "visible": False, "locked": False, "group": "FinOps", "order": 15},
]

INITIAL_CANVAS_NODES: list[dict[str, Any]] = [
    {
        "id": "node-user",
        "label": "Enterprise Customer",
        "kind": "user",
        "layer": "L1",
        "zoom_min": "organization",
        "step_number": 1,
        "x": 40,
        "y": 150,
        "owner": "Product",
        "env": "production",
        "cost_usd": 0,
        "beginner_summary": "A customer submits a cross-border payment request from web or mobile.",
        "analogy": "Like handing a check to a bank teller to start verification.",
        "specs": {"protocol": "HTTPS/TLS 1.3", "auth": "OIDC PKCE"},
    },
    {
        "id": "node-apigw",
        "label": "AWS API Gateway",
        "kind": "api_gateway",
        "layer": "L2",
        "zoom_min": "system",
        "step_number": 2,
        "x": 230,
        "y": 150,
        "owner": "Platform SRE",
        "env": "production",
        "cost_usd": 420,
        "beginner_summary": "The front door that checks identity, rate limits, and routes requests safely.",
        "analogy": "Security checkpoint at an airport before reaching any gate.",
        "specs": {"throttle_rps": 5000, "auth": "JWT + mTLS", "waf": "enabled"},
    },
    {
        "id": "node-ecs-pay",
        "label": "payment-gateway-svc (ECS)",
        "kind": "aws_ecs",
        "layer": "L3",
        "zoom_min": "application",
        "step_number": 3,
        "x": 440,
        "y": 150,
        "owner": "Payment Processing",
        "env": "production",
        "cost_usd": 14200,
        "beginner_summary": "Core payment service that applies business rules (BR-PAY-101) and coordinates fraud checks.",
        "analogy": "The head cashier verifying amount, rules, and routing to the vault.",
        "ecs_details": {
            "cluster": "prod-payments-ecs-cluster",
            "task_definition": "payment-gateway:48 (2 vCPU / 4 GB)",
            "desired_count": 6,
            "containers": ["api-fastapi", "otel-sidecar"],
            "repo": "acme-fintech/payment-gateway-svc",
            "commit": "8f31a2c",
            "endpoints": ["POST /api/v2/payments/authorize"],
            "classes_functions": ["PaymentController.authorize()", "RuleEvaluator.eval_br_pay_101()"],
            "business_rules": ["BR-PAY-101 v2.4.0"],
            "db_operations": ["INSERT core.payment_transactions"],
            "p95_ms": 89.2,
            "cpu_pct": 54,
        },
        "code_snippet": "def authorize_payment(tx: PaymentRequest) -> Decision:\n    risk = fraud_client.evaluate(tx)\n    if tx.amount_usd >= 10000 and risk.score >= 0.65:\n        return Decision.HOLD_COMPLIANCE\n    return Decision.AUTO_APPROVE",
    },
    {
        "id": "node-lambda-fraud",
        "label": "fraud-precheck (Lambda)",
        "kind": "aws_lambda",
        "layer": "L7",
        "zoom_min": "application",
        "step_number": 4,
        "x": 680,
        "y": 55,
        "owner": "Agentic Orchestration",
        "env": "production",
        "cost_usd": 1850,
        "beginner_summary": "Fast serverless AI function that checks merchant patterns and scores fraud risk.",
        "analogy": "A specialist detective called in seconds to inspect suspicious patterns.",
        "lambda_details": {
            "trigger": "EventBridge / Sync Invoke",
            "handler": "handler.evaluate_fraud",
            "timeout_sec": 15,
            "memory_mb": 1024,
            "retry_policy": "2 retries with DLQ",
            "cold_start_p95_ms": 145.0,
            "model": "claude-3-7-sonnet + pgvector",
            "guardrails": ["PII Redaction", "Token Budget <= 50k"],
            "invocation_cost_usd": 0.0147,
        },
        "code_snippet": "def evaluate_fraud(event, context):\n    vectors = pgvector.search(event['merchant_id'], top_k=5)\n    return llm_gateway.score(event, vectors, guardrail='pii_strict')",
    },
    {
        "id": "node-rds-ledger",
        "label": "ledger_prod (PostgreSQL RDS)",
        "kind": "database",
        "layer": "L5",
        "zoom_min": "service",
        "step_number": 5,
        "x": 680,
        "y": 245,
        "owner": "Payment Processing",
        "env": "production",
        "cost_usd": 3400,
        "beginner_summary": "Encrypted database storing every payment transaction and ledger balance.",
        "analogy": "The fireproof bank vault ledger recording every cent.",
        "erd": {
            "table": "core.payment_transactions",
            "columns": [
                {"name": "transaction_id", "type": "uuid", "key": "PK"},
                {"name": "account_id", "type": "uuid", "key": "FK -> accounts.id"},
                {"name": "amount_usd", "type": "numeric(18,2)", "key": "PCI"},
                {"name": "risk_score", "type": "float8", "key": ""},
                {"name": "decision_status", "type": "varchar(40)", "key": "IDX"},
            ],
            "sql_ddl": "CREATE TABLE core.payment_transactions (\n  transaction_id UUID PRIMARY KEY,\n  account_id UUID NOT NULL REFERENCES core.accounts(id),\n  amount_usd NUMERIC(18,2) NOT NULL,\n  risk_score DOUBLE PRECISION,\n  decision_status VARCHAR(40) NOT NULL\n);",
        },
    },
    {
        "id": "node-vector",
        "label": "pgvector (Merchant Embeddings)",
        "kind": "vector_db",
        "layer": "L7",
        "zoom_min": "service",
        "step_number": 6,
        "x": 910,
        "y": 55,
        "owner": "Agentic Orchestration",
        "env": "production",
        "cost_usd": 1200,
        "beginner_summary": "AI memory storing numerical fingerprints of past merchant behavior.",
        "analogy": "An indexed library of past fraud cases for instant comparison.",
        "specs": {"dimensions": 1536, "index": "HNSW", "p95_ms": 38.6},
    },
]

INITIAL_CANVAS_EDGES: list[dict[str, Any]] = [
    {"id": "edge-1", "source": "node-user", "target": "node-apigw", "label": "1. HTTPS POST", "layer": "L2"},
    {"id": "edge-2", "source": "node-apigw", "target": "node-ecs-pay", "label": "2. Authorize", "layer": "L3"},
    {"id": "edge-3", "source": "node-ecs-pay", "target": "node-lambda-fraud", "label": "3. Score Risk", "layer": "L7"},
    {"id": "edge-4", "source": "node-lambda-fraud", "target": "node-vector", "label": "4. Vector Search", "layer": "L7"},
    {"id": "edge-5", "source": "node-ecs-pay", "target": "node-rds-ledger", "label": "5. Commit Tx", "layer": "L5"},
]


def compile_canonical_design(nodes: list[dict], edges: list[dict], layers: list[dict], project_name: str, environment: str) -> dict[str, Any]:
    total_cost = sum(float(n.get("cost_usd", 0)) for n in nodes)
    ir = {
        "schema_version": "1.0.0",
        "project": project_name,
        "environment": environment,
        "compiled_at": datetime.now(timezone.utc).isoformat(),
        "layers_active": [l["id"] for l in layers if l.get("visible")],
        "entities": [
            {
                "id": n["id"],
                "label": n["label"],
                "kind": n["kind"],
                "layer": n["layer"],
                "owner": n.get("owner", "Unassigned"),
                "monthly_cost_usd": n.get("cost_usd", 0),
            }
            for n in nodes
        ],
        "relationships": [{"source": e["source"], "target": e["target"], "label": e["label"]} for e in edges],
        "estimated_monthly_cost_usd": total_cost,
    }

    spec_lines = [
        f"# {project_name} — Canonical Specification ({environment})",
        "",
        f"Compiled at: `{ir['compiled_at']}` | Estimated Monthly Cost: **${total_cost:,.2f}**",
        "",
        "## 1. Architecture Components",
    ]
    for n in nodes:
        spec_lines.append(f"- **{n['label']}** (`{n['kind']}`, Layer `{n['layer']}`, Owner: {n.get('owner', 'Unassigned')}): {n.get('beginner_summary', '')}")
    spec_lines.append("\n## 2. Execution & Data Flow")
    for e in edges:
        spec_lines.append(f"- `{e['source']}` -> `{e['target']}` ({e['label']})")

    return {"intermediate_representation": ir, "markdown_spec": "\n".join(spec_lines)}


def validate_canonical_design(nodes: list[dict], edges: list[dict]) -> dict[str, Any]:
    score = 100
    deductions: list[dict[str, Any]] = []

    connected_ids = {e["source"] for e in edges} | {e["target"] for e in edges}
    for n in nodes:
        if n["id"] not in connected_ids:
            score -= 8
            deductions.append({
                "failed_rule": "ORPHAN_COMPONENT",
                "affected_component": n["label"],
                "severity": "medium",
                "evidence": f"Node {n['id']} has 0 incoming/outgoing edges",
                "explanation": "Disconnected components cannot participate in runtime execution or observability.",
                "recommended_correction": "Connect this node to an upstream caller or downstream dependency.",
            })
        if not n.get("owner"):
            score -= 5
            deductions.append({
                "failed_rule": "MISSING_OWNERSHIP",
                "affected_component": n["label"],
                "severity": "high",
                "evidence": "owner field is empty",
                "explanation": "Every production component requires an owning team for on-call & incident routing.",
                "recommended_correction": "Assign an owning team in the Inspector.",
            })
        if n.get("kind") in ("aws_lambda", "ai_agent") and not n.get("lambda_details", {}).get("guardrails") and not n.get("specs", {}).get("guardrails"):
            score -= 6
            deductions.append({
                "failed_rule": "AI_GUARDRAIL_MISSING",
                "affected_component": n["label"],
                "severity": "high",
                "evidence": "No guardrail or token budget policy attached",
                "explanation": "AI nodes without guardrails risk unbounded loops or PII leakage.",
                "recommended_correction": "Attach PII redaction and token budget policies.",
            })

    has_db = any(n.get("kind") == "database" for n in nodes)
    if has_db and not any("backup" in str(n).lower() or "rds" in n.get("label", "").lower() for n in nodes):
        score -= 5
        deductions.append({
            "failed_rule": "DB_RESILIENCE_POLICY",
            "affected_component": "Database Layer",
            "severity": "medium",
            "evidence": "No automated backup/multi-AZ indicator",
            "explanation": "Single-node databases represent a single point of failure.",
            "recommended_correction": "Enable Multi-AZ & automated snapshots.",
        })

    return {
        "score": max(score, 0),
        "classification": "predicted_architectural_score",
        "deductions": deductions,
        "summary": f"Validated {len(nodes)} components and {len(edges)} connections.",
    }


def generate_code_and_terraform(nodes: list[dict], language: str = "python") -> dict[str, Any]:
    tf_blocks = [
        'provider "aws" {\n  region = var.aws_region\n}\n',
        'resource "aws_vpc" "main" {\n  cidr_block = "10.0.0.0/16"\n  enable_dns_hostnames = true\n}\n',
    ]
    tf_resources = [{"action": "create", "resource": "aws_vpc.main", "monthly_est_usd": 0}]

    for n in nodes:
        k = n.get("kind")
        safe = n["id"].replace("-", "_")
        if k == "api_gateway":
            tf_blocks.append(f'resource "aws_apigatewayv2_api" "{safe}" {{\n  name          = "{n["label"]}"\n  protocol_type = "HTTP"\n}}\n')
            tf_resources.append({"action": "create", "resource": f"aws_apigatewayv2_api.{safe}", "monthly_est_usd": 420})
        elif k == "aws_ecs":
            tf_blocks.append(f'resource "aws_ecs_service" "{safe}" {{\n  name            = "{n["label"]}"\n  desired_count   = 6\n  launch_type     = "FARGATE"\n}}\n')
            tf_resources.append({"action": "create", "resource": f"aws_ecs_service.{safe}", "monthly_est_usd": n.get("cost_usd", 1200)})
        elif k == "aws_lambda":
            tf_blocks.append(f'resource "aws_lambda_function" "{safe}" {{\n  function_name = "{n["label"]}"\n  runtime       = "python3.12"\n  memory_size   = 1024\n  timeout       = 15\n}}\n')
            tf_resources.append({"action": "create", "resource": f"aws_lambda_function.{safe}", "monthly_est_usd": n.get("cost_usd", 250)})
        elif k == "database":
            tf_blocks.append(f'resource "aws_db_instance" "{safe}" {{\n  identifier     = "{safe}"\n  engine         = "postgres"\n  instance_class = "db.r6g.large"\n  multi_az       = true\n}}\n')
            tf_resources.append({"action": "create", "resource": f"aws_db_instance.{safe}", "monthly_est_usd": n.get("cost_usd", 850)})

    code_diff = (
        f"--- a/src/generated_handler.{ 'py' if language == 'python' else 'ts' }\n"
        f"+++ b/src/generated_handler.{ 'py' if language == 'python' else 'ts' }\n"
        "@@ -1,4 +1,10 @@\n"
        "+# Auto-generated from Canonical Visual Architecture (preserves custom blocks)\n"
        "+def execute_pipeline(request):\n"
        "+    # [CUSTOM_CODE_PRESERVED_START]\n"
        "+    # Existing custom validation hooks remain untouched\n"
        "+    # [CUSTOM_CODE_PRESERVED_END]\n"
        "+    return {'status': 'ok'}\n"
    )

    return {
        "language": language,
        "code_diff": code_diff,
        "ast_summary": {
            "supported_languages": ["Python", "Java", "JavaScript", "TypeScript", "Go", "C#", "SQL", "Terraform HCL"],
            "functions_analyzed": 14,
            "unresolved_dynamic_calls": 1,
            "unobserved_paths": ["fallback_dlq_handler"],
        },
        "terraform_hcl": "\n".join(tf_blocks),
        "terraform_plan": {
            "create_count": len(tf_resources),
            "modify_count": 0,
            "destroy_count": 0,
            "resources": tf_resources,
            "approval_required": True,
        },
    }


def simulate_what_if(scenario: str, nodes: list[dict]) -> dict[str, Any]:
    base_cost = sum(float(n.get("cost_usd", 0)) for n in nodes)
    scenarios = {
        "10x_traffic": {
            "predicted_p95_ms": 215.0,
            "predicted_availability_pct": 99.85,
            "predicted_throughput_rps": 14200,
            "predicted_cost_usd": round(base_cost * 3.4, 2),
            "bottleneck": "PostgreSQL connection pool saturation (78.5% -> 98%+)",
            "confidence": "0.78 (predicted, not measured in live load test)",
        },
        "db_unavailable": {
            "predicted_p95_ms": 5000.0,
            "predicted_availability_pct": 12.0,
            "predicted_throughput_rps": 0,
            "predicted_cost_usd": base_cost,
            "bottleneck": "ledger_prod synchronous write fails without queue fallback",
            "confidence": "0.91 (predicted)",
        },
        "ai_provider_outage": {
            "predicted_p95_ms": 195.0,
            "predicted_availability_pct": 98.4,
            "predicted_throughput_rps": 1390,
            "predicted_cost_usd": round(base_cost * 0.85, 2),
            "bottleneck": "fraud-precheck falls back to deterministic rule BR-PAY-101",
            "confidence": "0.84 (predicted)",
        },
        "region_failure": {
            "predicted_p95_ms": 340.0,
            "predicted_availability_pct": 99.5,
            "predicted_throughput_rps": 1100,
            "predicted_cost_usd": round(base_cost * 1.45, 2),
            "bottleneck": "Cross-region DNS failover + RDS read-replica promotion (~45s)",
            "confidence": "0.74 (predicted)",
        },
    }
    selected = scenarios.get(scenario, scenarios["10x_traffic"])
    return {"scenario": scenario, "origin": "architectural_prediction", **selected}


def evaluate_12_quality_scores(nodes: list[dict], validation_score: int) -> dict[str, Any]:
    dimensions = [
        {"name": "1. Architecture Quality", "score": validation_score, "status": "passed" if validation_score >= 80 else "failed"},
        {"name": "2. Business Logic Correctness", "score": 96, "status": "passed"},
        {"name": "3. Code Quality", "score": 89, "status": "passed"},
        {"name": "4. Database Quality", "score": 91, "status": "passed"},
        {"name": "5. Data Quality", "score": 97, "status": "passed"},
        {"name": "6. AI Quality", "score": 94, "status": "passed"},
        {"name": "7. Agent Reliability", "score": 92, "status": "passed"},
        {"name": "8. Security Controls", "score": 88, "status": "passed"},
        {"name": "9. Test Coverage", "score": 89, "status": "passed"},
        {"name": "10. Performance", "score": 84, "status": "passed"},
        {"name": "11. Infrastructure Readiness", "score": 90, "status": "passed"},
        {"name": "12. Production Readiness", "score": 87, "status": "passed"},
    ]
    return {
        "overall_readiness": round(sum(d["score"] for d in dimensions) / len(dimensions), 1),
        "dimensions": dimensions,
        "test_counts": {"passed": 42, "failed": 0, "blocked": 0, "skipped": 1, "not_executed": 2, "insufficient_evidence": 0},
    }
