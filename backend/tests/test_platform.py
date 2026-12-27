import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.telemetry_service import compute_all_percentiles, merge_histograms


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def get_token(client: TestClient, email: str = "admin@engineeringos.dev") -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "EngineeringOS!2026"})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_auth_and_rbac(client):
    unauth = client.get("/api/v1/command-center")
    assert unauth.status_code == 401

    viewer_token = get_token(client, "viewer@engineeringos.dev")
    res = client.post(
        "/api/v1/business-rules",
        headers={"Authorization": f"Bearer {viewer_token}"},
        json={"rule_code": "BR-TEST-1", "name": "Unauthorized Rule"},
    )
    assert res.status_code == 403

    admin_token = get_token(client, "admin@engineeringos.dev")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
    assert me.status_code == 200
    assert me.json()["system_role"] == "admin"


def test_command_center_and_knowledge_graph(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    cc = client.get("/api/v1/command-center", headers=headers)
    assert cc.status_code == 200
    data = cc.json()
    assert data["kpis"]["active_services"] >= 3
    assert data["data_origin"] == "demonstration"

    search = client.get("/api/v1/search?q=payment", headers=headers)
    assert search.status_code == 200
    assert len(search.json()["results"]) >= 1

    svc_id = data["services"][0]["id"]
    impact = client.get(f"/api/v1/graph/impact/{svc_id}", headers=headers)
    assert impact.status_code == 200
    assert impact.json()["total_impacted"] >= 1


def test_business_rule_simulation_and_diagnostics(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    rules = client.get("/api/v1/business-rules", headers=headers).json()
    assert len(rules) >= 2
    pay_rule = next(r for r in rules if r["rule_code"] == "BR-PAY-101")

    sim = client.post(
        f"/api/v1/business-rules/{pay_rule['id']}/simulate",
        headers=headers,
        json={"inputs": {"amount_usd": 15000, "risk_score": 0.72}},
    )
    assert sim.status_code == 200
    assert sim.json()["final_outcome"]["decision"] == "HOLD_COMPLIANCE"

    diag = client.get("/api/v1/business-rules/diagnostics", headers=headers)
    assert diag.status_code == 200
    assert "conflicts" in diag.json()


def test_mergeable_histogram_percentiles():
    h1 = {"5": 50, "10": 50, "25": 0, "50": 0, "100": 0}
    h2 = {"5": 0, "10": 0, "25": 50, "50": 50, "100": 0}
    merged = merge_histograms([h1, h2])
    pcts = compute_all_percentiles(merged)
    assert pcts["sample_count"] == 200
    assert 5.0 <= pcts["p50_ms"] <= 25.0
    assert pcts["p95_ms"] >= pcts["p50_ms"]


def test_architecture_drift_and_reverse_dependencies(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    drift = client.get("/api/v1/architecture/drift", headers=headers)
    assert drift.status_code == 200
    assert drift.json()["drift_detected"] is True
    assert len(drift.json()["undocumented_nodes"]) >= 1

    dbs = client.get("/api/v1/databases", headers=headers).json()
    rev = client.get(f"/api/v1/databases/{dbs[0]['id']}/reverse-dependencies?column=amount_usd", headers=headers)
    assert rev.status_code == 200
    assert rev.json()["selected_column"] == "amount_usd"


def test_agent_execution_and_copilot(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    agents = client.get("/api/v1/agents", headers=headers).json()
    exec_res = client.post(
        f"/api/v1/agents/{agents[0]['id']}/execute",
        headers=headers,
        json={"task_prompt": "Analyze impact of BR-PAY-101 update", "require_approval": True},
    )
    assert exec_res.status_code == 200
    assert exec_res.json()["status"] == "awaiting_approval"

    cop = client.post(
        "/api/v1/copilot/query",
        headers=headers,
        json={"query": "Why did P99 latency increase after yesterday's deployment?"},
    )
    assert cop.status_code == 200
    assert len(cop.json()["evidence"]) >= 1

    # HITL decision on pending execution
    exec_id = exec_res.json()["execution_id"]
    dec = client.post(f"/api/v1/ai-executions/{exec_id}/decision?decision=approved", headers=headers)
    assert dec.status_code == 200
    assert dec.json()["human_approval_status"] == "approved"


def test_extended_enterprise_workflows(client):
    import uuid
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Create agent
    ag = client.post(
        "/api/v1/agents",
        headers=headers,
        json={"agent_code": f"AGT-SEC-{uuid.uuid4().hex[:4]}", "name": "Security Review Agent", "role": "Security Review Agent"},
    )
    assert ag.status_code == 200

    # Source graph
    sg = client.get("/api/v1/source-graph", headers=headers)
    assert sg.status_code == 200
    assert len(sg.json()["chains"]) >= 1

    # Autonomous 26-step workflow
    wf = client.post(
        "/api/v1/autonomous-workflow/run",
        headers=headers,
        json={"objective": "Add real-time velocity limit check", "priority": "high"},
    )
    assert wf.status_code == 200
    assert wf.json()["requirement"]["status"] == "pending_tdrc_approval"

    # Incident create & resolve
    svcs = client.get("/api/v1/services", headers=headers).json()
    inc = client.post(
        "/api/v1/incidents",
        headers=headers,
        json={"service_id": svcs[0]["id"], "title": "Test Spike", "severity": "sev3"},
    )
    assert inc.status_code == 200
    res_inc = client.patch(f"/api/v1/incidents/{inc.json()['id']}", headers=headers, json={"status": "resolved"})
    assert res_inc.status_code == 200
    assert res_inc.json()["status"] == "resolved"

    # Deployment rollback
    deps = client.get("/api/v1/deployments", headers=headers).json()["deployments"]
    rb = client.post(f"/api/v1/deployments/{deps[0]['id']}/rollback", headers=headers)
    assert rb.status_code == 200
    assert "rollback" in rb.json()["version"]

    # Governance review
    govs = client.get("/api/v1/governance", headers=headers).json()
    rev = client.patch(
        f"/api/v1/governance/{govs[0]['id']}/review",
        headers=headers,
        json={"review_status": "verified", "evidence_count": govs[0]["evidence_count"] + 1},
    )
    assert rev.status_code == 200
    assert rev.json()["review_status"] == "verified"


def test_visual_engineering_engine(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    state = client.get("/api/v1/visual-studio/state", headers=headers).json()
    assert len(state["layers"]) == 15
    assert len(state["nodes"]) >= 6

    comp = client.post("/api/v1/visual-studio/compile", headers=headers, json=state)
    assert comp.status_code == 200
    assert "intermediate_representation" in comp.json()
    assert "Canonical Specification" in comp.json()["markdown_spec"]

    val = client.post("/api/v1/visual-studio/validate", headers=headers, json={"nodes": state["nodes"], "edges": state["edges"]})
    assert val.status_code == 200
    assert 0 <= val.json()["score"] <= 100

    gen = client.post("/api/v1/visual-studio/generate", headers=headers, json={"nodes": state["nodes"], "language": "python"})
    assert gen.status_code == 200
    assert "aws_ecs_service" in gen.json()["terraform_hcl"]

    sim = client.post("/api/v1/visual-studio/simulate", headers=headers, json={"scenario": "10x_traffic", "nodes": state["nodes"]})
    assert sim.status_code == 200
    assert sim.json()["origin"] == "architectural_prediction"

    qual = client.post("/api/v1/visual-studio/quality-scores", headers=headers, json={"nodes": state["nodes"], "edges": state["edges"]})
    assert qual.status_code == 200
    assert len(qual.json()["dimensions"]) == 12

    dod = client.get("/api/v1/visual-studio/dod", headers=headers)
    assert dod.status_code == 200
    assert len(dod.json()["conditions"]) == 10


def test_plugin_ecosystem(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    cat = client.get("/api/v1/plugins/catalog", headers=headers).json()
    assert len(cat["plugin_types"]) == 20
    assert len(cat["plugins"]) >= 4

    # Install & disable community plugin
    pid = "com.engineeringos.community.figma-sync"
    inst = client.post(f"/api/v1/plugins/{pid}/lifecycle?action=install", headers=headers)
    assert inst.status_code == 200
    assert inst.json()["installed"] is True

    dis = client.post(f"/api/v1/plugins/{pid}/lifecycle?action=emergency_disable", headers=headers)
    assert dis.status_code == 200
    assert dis.json()["circuit_breaker"] == "open"

    # AI Plugin Builder
    ai_p = client.post(
        "/api/v1/plugins/ai-builder",
        headers=headers,
        json={"prompt": "Create a Kafka layer plugin with database schema validation"},
    )
    assert ai_p.status_code == 200
    assert ai_p.json()["validation"]["manifest_valid"] is True
    assert "plugin.yaml" in ai_p.json()["generated_files"]

    # Universal Connector Builder
    conn = client.post(
        "/api/v1/plugins/connector-builder",
        headers=headers,
        json={"name": "Grafana Metrics", "protocol": "REST / OpenAPI", "adapter": "grafana"},
    )
    assert conn.status_code == 200
    assert conn.json()["ecosystem_adapter"] == "grafana"

    # Typed Event Bus
    ev = client.post(
        "/api/v1/plugins/events/emit",
        headers=headers,
        json={"topic": "architecture.updated", "payload": {"node": "ecs"}},
    )
    assert ev.status_code == 200
    assert ev.json()["status"] == "dispatched"


def test_universal_integration_hub(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    ov = client.get("/api/v1/hub/overview", headers=headers).json()
    assert len(ov["connections"]) >= 3
    assert len(ov["tools"]) >= 4

    # Invoke low-risk tool via gateway with sensitive field redaction
    gw_ok = client.post(
        "/api/v1/hub/gateway/invoke",
        headers=headers,
        json={"agent_id": "AGT-ARCH-01", "tool_id": "tool-pg-schema", "inputs": {"token": "abc123", "table": "tx"}},
    )
    assert gw_ok.status_code == 200
    assert gw_ok.json()["sanitized_input"]["token"] == "***REDACTED***"

    # Invoke high-risk tool -> goes to Approval Inbox -> Approve
    gw_apr = client.post(
        "/api/v1/hub/gateway/invoke",
        headers=headers,
        json={"agent_id": "AGT-ARCH-01", "tool_id": "tool-gh-pr-merge", "inputs": {"pr": 42}},
    )
    assert gw_apr.status_code == 200
    assert gw_apr.json()["status"] == "awaiting_approval"

    ov2 = client.get("/api/v1/hub/overview", headers=headers).json()
    apr_id = ov2["approval_inbox"][0]["approval_id"]
    dec = client.post(f"/api/v1/hub/approvals/{apr_id}/decide?decision=approved", headers=headers)
    assert dec.status_code == 200
    assert dec.json()["status"] == "approved"


def test_model_studio_and_hardware(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    hw = client.get("/api/v1/model-studio/hardware", headers=headers).json()
    assert hw["hardware"]["cpu"]["logical_cores"] >= 1
    assert hw["hardware"]["memory"]["total_gb"] > 0

    models = client.get("/api/v1/model-studio/models", headers=headers).json()
    assert len(models["models"]) >= 3

    arch = client.get(f"/api/v1/model-studio/models/architecture?model_id={models['models'][0]['id']}", headers=headers).json()
    assert arch["original_artifact_preserved"] is True

    est = client.post(
        "/api/v1/model-studio/estimate",
        headers=headers,
        json={"model_id": models["models"][0]["id"], "method": "QLoRA", "quantization": "NF4"},
    ).json()
    assert est["memory_breakdown_gb"]["total_estimated_vram_gb"] > 0

    job = client.post(
        "/api/v1/model-studio/jobs",
        headers=headers,
        json={"model_id": models["models"][0]["id"], "dataset_id": "ds-payments-sft-v2", "method": "QLoRA", "mode": "beginner"},
    ).json()
    assert job["detached_from_ui"] is True
    ckpt = client.post(f"/api/v1/model-studio/jobs/{job['job_id']}/control?action=checkpoint", headers=headers).json()
    assert len(ckpt["checkpoints"]) >= 2

    q = client.post("/api/v1/model-studio/quantize", headers=headers, json={"model_id": models["models"][0]["id"], "target_format": "NF4"}).json()
    assert q["original_preserved"] is True

    fav = client.post("/api/v1/model-studio/favorites", headers=headers, json={"resource_type": "model", "resource_id": "m1", "label": "Test Fav"}).json()
    assert fav["pinned"] is True





