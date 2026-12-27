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


def test_acceptance_7_part_and_custom_dashboards(client):
    admin_tok = get_token(client, "admin@engineeringos.dev")
    viewer_tok = get_token(client, "viewer@engineeringos.dev")
    headers = {"Authorization": f"Bearer {admin_tok}"}
    v_headers = {"Authorization": f"Bearer {viewer_tok}"}

    # 1. Create private project 'Payment Review' with no cloud credentials
    ws = client.get("/api/v1/workspaces", headers=headers).json()[0]
    proj = client.post(
        f"/api/v1/workspaces/{ws['id']}/projects",
        headers=headers,
        json={"name": "Payment Review", "creation_source": "blank"},
    ).json()
    assert proj["visibility"] == "private"
    assert proj["environment"] == "unbound"
    pid = proj["id"]

    pages = [{"id": "page-1", "name": "AWS Payment Review"}, {"id": "page-2", "name": "Azure & GCP Alternatives"}]
    entities = [
        {"id": "ent-ecs", "display_name": "Payment Service (ECS)", "kind": "ECS", "provider": "aws", "plugin_id": "com.engineeringos.official.aws-terraform", "owner": "Payments", "revision": 1},
        {"id": "ent-rds", "display_name": "Payments DB (PostgreSQL)", "kind": "RDS", "provider": "aws", "plugin_id": "com.engineeringos.official.aws-terraform", "owner": "Payments", "revision": 1},
        {"id": "ent-sqs", "display_name": "Payment Events (SQS)", "kind": "SQS", "provider": "aws", "plugin_id": "com.engineeringos.official.aws-terraform", "owner": "Payments", "revision": 1},
        {"id": "ent-lambda", "display_name": "Risk Consumer (Lambda)", "kind": "Lambda", "provider": "aws", "plugin_id": "com.engineeringos.official.aws-terraform", "owner": "Risk", "revision": 1},
        {"id": "ent-az", "display_name": "Azure Container Apps", "kind": "Container Apps", "provider": "azure", "plugin_id": "pack.azure", "owner": "Cloud", "revision": 1},
        {"id": "ent-gcp", "display_name": "GCP Cloud Run", "kind": "Cloud Run", "provider": "gcp", "plugin_id": "pack.gcp", "owner": "Cloud", "revision": 1},
    ]
    occurrences = [
        {"id": "occ-ecs", "entity_id": "ent-ecs", "page_id": "page-1", "layer_id": "system", "x": 60, "y": 100, "width": 160, "height": 58},
        {"id": "occ-sqs", "entity_id": "ent-sqs", "page_id": "page-1", "layer_id": "system", "x": 280, "y": 100, "width": 160, "height": 58},
        {"id": "occ-lambda", "entity_id": "ent-lambda", "page_id": "page-1", "layer_id": "system", "x": 500, "y": 100, "width": 160, "height": 58},
        {"id": "occ-az", "entity_id": "ent-az", "page_id": "page-2", "layer_id": "system", "x": 80, "y": 100, "width": 160, "height": 58},
        {"id": "occ-gcp", "entity_id": "ent-gcp", "page_id": "page-2", "layer_id": "system", "x": 300, "y": 100, "width": 160, "height": 58},
    ]
    relationships = [
        {"id": "rel-1", "page_id": "page-1", "source_occ_id": "occ-ecs", "target_occ_id": "occ-sqs", "label": "PaymentCreated", "kind": "event"},
        {"id": "rel-2", "page_id": "page-1", "source_occ_id": "occ-sqs", "target_occ_id": "occ-lambda", "label": "Trigger", "kind": "event"},
    ]
    mappings = [
        {"id": "map-amt", "source_field": "POST /payments.amount", "source_type": "DECIMAL(18,2)", "operation": "Parse exact decimal", "target_field": "payments.amount", "target_type": "DECIMAL(18,2)"}
    ]
    save_res = client.put(
        f"/api/v1/projects/{pid}/canvas",
        headers=headers,
        json={"pages": pages, "entities": entities, "occurrences": occurrences, "relationships": relationships, "layers": [], "mappings": mappings},
    )
    assert save_res.status_code == 200

    # 2. Left join preview (no FK / no DDL)
    jp = client.post(
        f"/api/v1/projects/{pid}/database/join-preview",
        headers=headers,
        json={"left_table": "customers", "left_col": "id", "right_table": "payments", "right_col": "customer_id", "join_type": "LEFT JOIN"},
    ).json()
    assert jp["ddl_executed"] is False
    assert jp["foreign_key_created"] is False
    assert "LEFT JOIN payments" in jp["sql_preview"]

    # 3. Precision change impact report
    imp = client.post(
        f"/api/v1/projects/{pid}/mapping/impact",
        headers=headers,
        json={"field_name": "payments.amount", "new_spec": "DECIMAL(18,4)"},
    ).json()
    assert imp["affected_mappings_count"] >= 1
    assert len(imp["affected_tests"]) >= 1

    # 4. Select Lambda and run Explain (missing repo & telemetry links marked)
    exp = client.post(
        f"/api/v1/projects/{pid}/agents/run",
        headers=headers,
        json={"agent_type": "explain", "selected_entity_id": "ent-lambda"},
    ).json()
    assert len(exp["missing_evidence"]) >= 2

    # 5. Mapping agent -> viewer cannot apply patch -> admin accepts 1, rejects 1, reload verifies
    mp = client.post(f"/api/v1/projects/{pid}/agents/run", headers=headers, json={"agent_type": "mapping"}).json()
    patch_id = mp["patch_id"]
    op0, op1 = mp["proposed_ops"][0]["op_id"], mp["proposed_ops"][1]["op_id"]

    viewer_attempt = client.post(
        f"/api/v1/projects/{pid}/patches/{patch_id}/apply",
        headers=v_headers,
        json={"accepted_op_ids": [op0], "rejected_op_ids": [op1]},
    )
    assert viewer_attempt.status_code == 403

    applied = client.post(
        f"/api/v1/projects/{pid}/patches/{patch_id}/apply",
        headers=headers,
        json={"accepted_op_ids": [op0], "rejected_op_ids": [op1]},
    ).json()
    assert applied["patch_status"] == "applied"
    reloaded = client.get(f"/api/v1/projects/{pid}", headers=headers).json()
    assert len(reloaded["revision"]["mappings"]) == 2

    # 6. Disable AWS plugin, reopen diagram, restore plugin, verify IDs & connections survive
    client.post("/api/v1/plugins/com.engineeringos.official.aws-terraform/lifecycle?action=disable", headers=headers)
    shp_disabled = client.get(f"/api/v1/projects/{pid}/shapes", headers=headers).json()
    assert shp_disabled["libraries"]["aws"]["enabled"] is False
    reopened = client.get(f"/api/v1/projects/{pid}", headers=headers).json()
    assert len(reopened["revision"]["relationships"]) == 2
    client.post("/api/v1/plugins/com.engineeringos.official.aws-terraform/lifecycle?action=enable", headers=headers)

    # 7. Export & reimport .drawio XML round trip
    exp_xml = client.get(f"/api/v1/projects/{pid}/export/drawio", headers=headers).json()
    assert "<mxfile" in exp_xml["xml"]
    reimp = client.post(f"/api/v1/projects/{pid}/import/drawio", headers=headers, json={"xml": exp_xml["xml"]}).json()
    assert reimp["pages"] == 2
    assert reimp["nodes"] == 5
    assert reimp["connections"] == 2

    # Custom Dashboards
    dash = client.post(
        "/api/v1/dashboards",
        headers=headers,
        json={"name": "Payment Review KPIs", "widgets": [{"id": "w1", "type": "bar", "title": "Costs", "datasource": "service_costs", "span": 2}]},
    )
    assert dash.status_code == 200
    assert len(client.get("/api/v1/dashboards", headers=headers).json()) >= 1


def test_agent_studio_section_30_acceptance(client):
    token = get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Steps 1-4: Create Architecture Review Agent with 9-node workflow & skills
    ag = client.post(
        "/api/v1/agent-studio/agents",
        headers=headers,
        json={
            "name": "Architecture Review Agent",
            "business_objective": "Review GitHub repository and propose architecture improvement",
            "skills": ["architecture-analysis"],
            "tools": ["github_repo_reader"],
            "status": "active",
        },
    ).json()
    agent_id, v1_id = ag["agent_id"], ag["version_id"]

    # Step 5: Map repository.name -> project.repository_name
    mapped = client.post(
        "/api/v1/agent-studio/edge-mapping/test",
        headers=headers,
        json={"source_field": "repository.name", "target_field": "project.repository_name", "sample_payload": {"repository": {"name": "Jalendar10/engineering-os"}}},
    ).json()
    assert mapped["valid"] is True
    assert mapped["mapped_value"] == "Jalendar10/engineering-os"

    # Steps 6-10: Execute workflow, inspect GitHub node, checkpoints, state, diagram & diff
    run_res = client.post(
        f"/api/v1/agent-studio/agents/{agent_id}/run",
        headers=headers,
        json={"prompt": "Review this GitHub repository and propose an architecture improvement.", "repository_name": "Jalendar10/engineering-os"},
    ).json()
    assert len(run_res["checkpoints"]) == 9
    thread_id = run_res["thread_id"]
    cps = client.get(f"/api/v1/agent-studio/threads/{thread_id}/checkpoints", headers=headers).json()
    gh_cp = next(c for c in cps if "github" in c["node_label"].lower())
    assert gh_cp["tool_args"]["repository"] == "Jalendar10/engineering-os"
    assert gh_cp["data_origin"] == "fixture_controlled"

    # Replay from checkpoint preserves original & uses idempotent simulated tools
    replay = client.post(f"/api/v1/agent-studio/threads/{thread_id}/replay", headers=headers).json()
    assert replay["original_preserved"] is True

    # Step 11: Save execution as dataset example
    ds = client.post(
        "/api/v1/agent-studio/datasets/examples",
        headers=headers,
        json={"dataset_name": "Architecture Review Eval Set", "input_prompt": "Review repo", "reference_output": run_res["assistant_reply"], "source_thread_id": thread_id},
    ).json()
    dataset_id = ds["dataset_id"]

    # Steps 12-15: Create v2 agent, run v1 vs v2 experiment, inspect regression
    v2 = client.post(
        f"/api/v1/agent-studio/agents/{agent_id}/versions",
        headers=headers,
        json={"version_label": "v2", "system_prompt": "Be concise and structured (v2)."},
    ).json()
    exp = client.post(
        "/api/v1/agent-studio/experiments/run",
        headers=headers,
        json={"name": "v1 vs v2 Arch Review", "dataset_id": dataset_id, "agent_v1_id": v1_id, "agent_v2_id": v2["version_id"]},
    ).json()
    assert exp["results"]["v2_avg_score"] > exp["results"]["v1_avg_score"]
    assert exp["results"]["regressions"][0]["thread_id"] == thread_id







