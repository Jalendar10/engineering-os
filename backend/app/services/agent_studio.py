from datetime import datetime, timezone
from typing import Any
import uuid

NODE_CATALOG = {
    "Agent": ["Supervisor agent", "Planning agent", "Research agent", "Business analyst agent", "Development agent", "Testing agent", "Review agent", "Custom agent", "Subagent"],
    "AI": ["LLM invocation", "Embedding model", "Model router", "Prompt template", "Context builder", "RAG retrieval", "Reranker", "Vector search", "Structured output", "Model fallback", "Classification", "Guardrail", "Evaluation"],
    "Logic": ["Start", "End", "Condition", "Switch", "Parallel execution", "Sequential execution", "Loop", "Retry", "Delay", "Merge", "Split", "Map", "Reduce", "State update", "Exception handler", "Checkpoint", "Human approval", "Interrupt", "Resume"],
    "Integration": ["GitHub", "Google Drive", "Gmail", "Microsoft Teams", "Slack", "Jira", "AWS", "Azure", "GCP", "REST API", "GraphQL", "Database query", "MCP tool", "Webhook", "Custom plugin"],
    "Development": ["Generate code", "Review code", "Execute tests", "Generate Terraform", "Validate infrastructure", "Generate migration", "Build application", "Create pull request", "Deploy application"],
    "Data": ["Read dataset", "Transform data", "Validate data", "Filter records", "Join datasets", "Execute query", "Write data", "Generate embeddings", "Store vector", "Export results"],
}

EVAL_CATEGORIES = [
    "Task completion", "Answer correctness", "Business rule compliance",
    "Tool selection accuracy", "Tool argument accuracy", "Workflow correctness",
    "Retrieval relevance", "Groundedness", "Output schema validity",
    "Permission compliance", "Approval handling", "Error recovery",
    "Latency", "Cost efficiency", "Resource efficiency",
]

MODEL_GATEWAY_CONFIGS = [
    {
        "id": "gw-prod-balanced",
        "name": "Production Balanced Gateway",
        "primary_provider": "Google Gemini",
        "primary_model": "gemini-2.5-pro",
        "fallback_model": "claude-3-7-sonnet",
        "rate_limit_rpm": 120,
        "monthly_budget_usd": 1500.0,
        "timeout_sec": 45,
        "guardrails": ["PII Redaction", "Prompt Injection Filter", "Structured JSON Schema"],
    },
    {
        "id": "gw-local-ollama",
        "name": "Local Ollama Gateway",
        "primary_provider": "Ollama",
        "primary_model": "llama3.1:8b-instruct-q4_K_M",
        "fallback_model": "none (strict local constraint)",
        "rate_limit_rpm": 60,
        "monthly_budget_usd": 0.0,
        "timeout_sec": 60,
        "guardrails": ["Local Offline Isolation"],
    },
]


def default_arch_review_workflow() -> tuple[list[dict], list[dict]]:
    nodes = [
        {"id": "n-input", "label": "User input", "category": "Logic", "kind": "Start", "x": 40, "y": 140},
        {"id": "n-repo-sel", "label": "Repository selection", "category": "Integration", "kind": "GitHub", "x": 210, "y": 140, "config": {"repo": "Jalendar10/engineering-os"}},
        {"id": "n-gh-read", "label": "GitHub repository reader", "category": "Integration", "kind": "GitHub", "x": 380, "y": 140, "config": {"repo": "Jalendar10/engineering-os", "branch": "main"}},
        {"id": "n-src-ast", "label": "Source code analyzer", "category": "Development", "kind": "Review code", "x": 550, "y": 70},
        {"id": "n-arch-gen", "label": "Architecture generator", "category": "AI", "kind": "LLM invocation", "x": 550, "y": 210},
        {"id": "n-dep-ana", "label": "Dependency analyzer", "category": "Development", "kind": "Validate infrastructure", "x": 720, "y": 140},
        {"id": "n-rec-agent", "label": "Recommendation agent", "category": "Agent", "kind": "Review agent", "x": 890, "y": 140},
        {"id": "n-human", "label": "Human review", "category": "Logic", "kind": "Human approval", "x": 1060, "y": 140},
        {"id": "n-report", "label": "Final report", "category": "Logic", "kind": "End", "x": 1230, "y": 140},
    ]
    edges = [
        {"id": "e1", "source": "n-input", "target": "n-repo-sel", "label": "request", "mappings": []},
        {"id": "e2", "source": "n-repo-sel", "target": "n-gh-read", "label": "selected_repo", "mappings": []},
        {
            "id": "e3",
            "source": "n-gh-read",
            "target": "n-src-ast",
            "label": "repository.name -> project.repository_name",
            "mappings": [{"source_field": "repository.name", "target_field": "project.repository_name", "transform": "direct", "type": "string"}],
        },
        {"id": "e4", "source": "n-gh-read", "target": "n-arch-gen", "label": "repo_tree", "mappings": []},
        {"id": "e5", "source": "n-src-ast", "target": "n-dep-ana", "label": "ast_graph", "mappings": []},
        {"id": "e6", "source": "n-arch-gen", "target": "n-dep-ana", "label": "arch_diagram", "mappings": []},
        {"id": "e7", "source": "n-dep-ana", "target": "n-rec-agent", "label": "dependencies", "mappings": []},
        {"id": "e8", "source": "n-rec-agent", "target": "n-human", "label": "proposal_diff", "mappings": []},
        {"id": "e9", "source": "n-human", "target": "n-report", "label": "approved_report", "mappings": []},
    ]
    return nodes, edges


def validate_workflow_graph(nodes: list[dict], edges: list[dict]) -> dict[str, Any]:
    node_ids = {n["id"] for n in nodes}
    connected = {e["source"] for e in edges} | {e["target"] for e in edges}
    unreachable = [n["id"] for n in nodes if len(nodes) > 1 and n["id"] not in connected]
    invalid_edges = [e["id"] for e in edges if e["source"] not in node_ids or e["target"] not in node_ids]

    # Simple cycle check
    adj: dict[str, list[str]] = {nid: [] for nid in node_ids}
    for e in edges:
        if e["source"] in adj:
            adj[e["source"]].append(e["target"])
    has_cycle = False
    visiting: set[str] = set()
    visited: set[str] = set()

    def dfs(u: str):
        nonlocal has_cycle
        visiting.add(u)
        for v in adj.get(u, []):
            if v in visiting:
                has_cycle = True
            elif v not in visited:
                dfs(v)
        visiting.remove(u)
        visited.add(u)

    for nid in node_ids:
        if nid not in visited:
            dfs(nid)

    return {
        "valid": not unreachable and not invalid_edges and not has_cycle,
        "unreachable_nodes": unreachable,
        "invalid_edges": invalid_edges,
        "unbounded_loop_detected": has_cycle,
    }


def execute_workflow_run(
    nodes: list[dict],
    user_prompt: str,
    repo_name: str,
    system_prompt: str,
    is_replay: bool = False,
) -> dict[str, Any]:
    state: dict[str, Any] = {"user_prompt": user_prompt, "repo_input": repo_name, "mode": "replay_safe" if is_replay else "fixture_controlled"}
    checkpoints: list[dict[str, Any]] = []
    total_tokens = 0
    total_cost = 0.0

    for idx, node in enumerate(nodes):
        before = dict(state)
        nid = node["id"]
        label = node["label"]
        args = {}
        result = {}
        dur = 18.0

        if "github" in label.lower() or node.get("kind") == "GitHub":
            args = {"repository": repo_name, "branch": "main", "read_only": True}
            result = {
                "repository": {"name": repo_name, "languages": ["Python", "TypeScript"], "files_scanned": 42},
                "simulated_for_replay": is_replay,
            }
            state["project.repository_name"] = repo_name
            state["repo_files_scanned"] = 42
            dur = 46.0
        elif "architecture" in label.lower():
            result = {
                "generated_diagram": {"nodes": ["Next.js UI", "FastAPI Monolith", "SQLite/PostgreSQL", "Knowledge Graph"], "edges": 3},
            }
            state["generated_diagram"] = result["generated_diagram"]
            total_tokens += 1180
            total_cost += 0.0042
            dur = 185.0
        elif "recommendation" in label.lower():
            concise_mode = "concise" in system_prompt.lower() or "v2" in system_prompt.lower()
            result = {
                "recommendation": "Extract async telemetry worker & add Redis cache for Knowledge Graph impact queries.",
                "reviewable_diff": "--- a/backend/app/services/graph_service.py\n+++ b/backend/app/services/graph_service.py\n+# Add TTL cache for BFS impact_analysis",
                "style": "concise_structured" if concise_mode else "standard",
            }
            state["recommendation"] = result["recommendation"]
            state["reviewable_diff"] = result["reviewable_diff"]
            total_tokens += 940
            total_cost += 0.0036
            dur = 142.0
        else:
            result = {"node_completed": label}
            state[f"step_{idx}"] = "done"

        checkpoints.append({
            "step_index": idx,
            "node_id": nid,
            "node_label": label,
            "state_before": before,
            "state_after": dict(state),
            "tool_args": args,
            "tool_result": result,
            "duration_ms": dur,
            "status": "completed",
            "data_origin": "replay_simulated_tools" if is_replay else "fixture_controlled",
        })

    assistant_reply = (
        f"Completed architecture review for `{repo_name}` ({len(checkpoints)} steps, origin: `fixture_controlled`).\n\n"
        f"**Recommendation**: {state.get('recommendation', 'Review complete')}\n\n"
        f"**Reviewable Diff**:\n```diff\n{state.get('reviewable_diff', '')}\n```"
    )
    return {
        "checkpoints": checkpoints,
        "final_state": state,
        "assistant_reply": assistant_reply,
        "total_tokens": total_tokens,
        "total_cost_usd": round(total_cost, 4),
    }
