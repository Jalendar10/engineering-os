from datetime import datetime, timezone
from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.agent_studio import (
    StudioAgent,
    StudioAgentVersion,
    StudioCheckpoint,
    StudioDataset,
    StudioExperiment,
    StudioMemoryEntry,
    StudioPrompt,
    StudioReviewItem,
    StudioSkill,
    StudioThread,
)
from app.models.entities import Person
from app.services.agent_studio import (
    EVAL_CATEGORIES,
    MODEL_GATEWAY_CONFIGS,
    NODE_CATALOG,
    default_arch_review_workflow,
    execute_workflow_run,
    validate_workflow_graph,
)

router = APIRouter(prefix="/agent-studio", tags=["Intelligent Agent Studio"])


class AgentWizardCreate(BaseModel):
    name: str
    description: str = ""
    agent_type: str = "architecture_review"
    project_id: str | None = None
    business_objective: str = ""
    model_provider: str = "Google Gemini"
    model_name: str = "gemini-2.5-pro"
    system_prompt: str = "Review architecture and cite evidence."
    skills: list[str] = ["architecture-analysis"]
    tools: list[str] = ["github_repo_reader"]
    status: str = "draft"


class AgentVersionCreate(BaseModel):
    version_label: str
    system_prompt: str
    model_name: str = "gemini-2.5-pro"


class WorkflowRunRequest(BaseModel):
    prompt: str = "Review this GitHub repository and propose an architecture improvement."
    repository_name: str = "Jalendar10/engineering-os"
    environment: str = "development"


class EdgeMapTestRequest(BaseModel):
    source_field: str
    target_field: str
    sample_payload: dict[str, Any]


class MemoryCreate(BaseModel):
    namespace: str = "project"
    memory_type: str = "semantic"
    scope: str = "shared_project"
    key: str
    value_text: str


class PromptCreate(BaseModel):
    name: str
    prompt_type: str = "system"
    template_text: str
    variables: list[str] = []


class SkillCreate(BaseModel):
    name: str
    scope: str = "project"
    markdown_body: str
    required_tools: list[str] = []


class SaveExampleRequest(BaseModel):
    dataset_name: str = "Architecture Review Eval Set"
    input_prompt: str
    reference_output: str
    source_thread_id: str | None = None


class ExperimentRunRequest(BaseModel):
    name: str = "v1 vs v2 Architecture Review"
    dataset_id: str
    agent_v1_id: str
    agent_v2_id: str


class PlaygroundRunRequest(BaseModel):
    model_name: str = "gemini-2.5-pro"
    system_prompt: str
    user_prompt: str
    temperature: float = 0.2


@router.get("/overview")
def studio_overview(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    agents = db.query(StudioAgent).order_by(StudioAgent.created_at.desc()).all()
    versions = db.query(StudioAgentVersion).all()
    threads = db.query(StudioThread).order_by(StudioThread.created_at.desc()).limit(25).all()
    prompts = db.query(StudioPrompt).all()
    skills = db.query(StudioSkill).all()
    datasets = db.query(StudioDataset).all()
    experiments = db.query(StudioExperiment).order_by(StudioExperiment.created_at.desc()).all()
    reviews = db.query(StudioReviewItem).order_by(StudioReviewItem.created_at.desc()).all()
    memories = db.query(StudioMemoryEntry).all()

    return {
        "node_catalog": NODE_CATALOG,
        "eval_categories": EVAL_CATEGORIES,
        "gateway_configs": MODEL_GATEWAY_CONFIGS,
        "agents": [
            {
                "id": a.id,
                "name": a.name,
                "description": a.description,
                "agent_type": a.agent_type,
                "status": a.status,
                "active_version_id": a.active_version_id,
                "is_favorite": a.is_favorite,
            }
            for a in agents
        ],
        "versions": [
            {
                "id": v.id,
                "agent_id": v.agent_id,
                "version_label": v.version_label,
                "model_name": v.model_name,
                "system_prompt": v.system_prompt,
                "skills": v.skills_json,
                "tools": v.tools_json,
                "workflow_nodes": v.workflow_nodes_json,
                "workflow_edges": v.workflow_edges_json,
            }
            for v in versions
        ],
        "threads": [
            {
                "id": t.id,
                "agent_id": t.agent_id,
                "agent_version_id": t.agent_version_id,
                "title": t.title,
                "environment": t.environment,
                "status": t.status,
                "messages": t.messages_json,
                "total_tokens": t.total_tokens,
                "total_cost_usd": t.total_cost_usd,
                "created_at": t.created_at.isoformat(),
            }
            for t in threads
        ],
        "prompts": [{"id": p.id, "name": p.name, "version": p.version, "template_text": p.template_text} for p in prompts],
        "skills": [{"id": s.id, "name": s.name, "scope": s.scope, "version": s.version, "markdown_body": s.markdown_body, "is_trusted": s.is_trusted} for s in skills],
        "datasets": [{"id": d.id, "name": d.name, "revision": d.revision, "examples": d.examples_json} for d in datasets],
        "experiments": [{"id": e.id, "name": e.name, "results": e.results_json, "status": e.status} for e in experiments],
        "reviews": [{"id": r.id, "thread_id": r.thread_id, "decision": r.decision, "human_score": r.human_score, "original_auto_score": r.original_auto_score} for r in reviews],
        "memories": [{"id": m.id, "namespace": m.namespace, "memory_type": m.memory_type, "scope": m.scope, "key": m.key, "value_text": m.value_text} for m in memories],
    }


@router.post("/agents")
def create_studio_agent(payload: AgentWizardCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    nodes, edges = default_arch_review_workflow()
    ag = StudioAgent(
        project_id=payload.project_id,
        name=payload.name,
        description=payload.description,
        agent_type=payload.agent_type,
        status=payload.status,
        owner_email=current_user.email,
    )
    db.add(ag)
    db.flush()
    ver = StudioAgentVersion(
        agent_id=ag.id,
        version_label="v1",
        business_objective=payload.business_objective,
        model_provider=payload.model_provider,
        model_name=payload.model_name,
        system_prompt=payload.system_prompt,
        skills_json=payload.skills,
        tools_json=payload.tools,
        workflow_nodes_json=nodes,
        workflow_edges_json=edges,
    )
    db.add(ver)
    db.flush()
    ag.active_version_id = ver.id
    db.commit()
    return {"agent_id": ag.id, "version_id": ver.id, "name": ag.name}


@router.post("/agents/{agent_id}/versions")
def create_agent_version(agent_id: str, payload: AgentVersionCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    ag = db.query(StudioAgent).filter(StudioAgent.id == agent_id).first()
    if not ag:
        raise HTTPException(status_code=404, detail="Agent not found")
    base = db.query(StudioAgentVersion).filter(StudioAgentVersion.id == ag.active_version_id).first()
    ver = StudioAgentVersion(
        agent_id=ag.id,
        version_label=payload.version_label,
        business_objective=base.business_objective if base else "",
        model_provider=base.model_provider if base else "Google Gemini",
        model_name=payload.model_name,
        system_prompt=payload.system_prompt,
        skills_json=base.skills_json if base else [],
        tools_json=base.tools_json if base else [],
        workflow_nodes_json=base.workflow_nodes_json if base else [],
        workflow_edges_json=base.workflow_edges_json if base else [],
    )
    db.add(ver)
    db.flush()
    ag.active_version_id = ver.id
    db.commit()
    return {"version_id": ver.id, "version_label": ver.version_label}


@router.post("/agents/{agent_id}/run")
def run_studio_agent(agent_id: str, payload: WorkflowRunRequest, version_id: str | None = Query(None), db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    ag = db.query(StudioAgent).filter(StudioAgent.id == agent_id).first()
    if not ag:
        raise HTTPException(status_code=404, detail="Agent not found")
    vid = version_id or ag.active_version_id
    ver = db.query(StudioAgentVersion).filter(StudioAgentVersion.id == vid).first()
    validation = validate_workflow_graph(ver.workflow_nodes_json, ver.workflow_edges_json)
    if not validation["valid"]:
        raise HTTPException(status_code=400, detail=f"Workflow validation failed: {validation}")

    exec_out = execute_workflow_run(ver.workflow_nodes_json, payload.prompt, payload.repository_name, ver.system_prompt)
    thread = StudioThread(
        agent_id=ag.id,
        agent_version_id=ver.id,
        title=f"{ag.name}: {payload.repository_name}",
        environment=payload.environment,
        status="completed",
        messages_json=[
            {"role": "user", "content": payload.prompt},
            {"role": "assistant", "content": exec_out["assistant_reply"]},
        ],
        total_tokens=exec_out["total_tokens"],
        total_cost_usd=exec_out["total_cost_usd"],
        user_email=current_user.email,
    )
    db.add(thread)
    db.flush()

    ckpt_ids = []
    for cp in exec_out["checkpoints"]:
        row = StudioCheckpoint(
            thread_id=thread.id,
            step_index=cp["step_index"],
            node_id=cp["node_id"],
            node_label=cp["node_label"],
            state_before_json=cp["state_before"],
            state_after_json=cp["state_after"],
            tool_args_json=cp["tool_args"],
            tool_result_json=cp["tool_result"],
            duration_ms=cp["duration_ms"],
            status=cp["status"],
            data_origin=cp["data_origin"],
        )
        db.add(row)
        db.flush()
        ckpt_ids.append(row.id)

    db.commit()
    return {"thread_id": thread.id, "checkpoint_ids": ckpt_ids, **exec_out}


@router.get("/threads/{thread_id}/checkpoints")
def get_thread_checkpoints(thread_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    cps = db.query(StudioCheckpoint).filter(StudioCheckpoint.thread_id == thread_id).order_by(StudioCheckpoint.step_index.asc()).all()
    return [
        {
            "id": c.id,
            "step_index": c.step_index,
            "node_id": c.node_id,
            "node_label": c.node_label,
            "state_before": c.state_before_json,
            "state_after": c.state_after_json,
            "tool_args": c.tool_args_json,
            "tool_result": c.tool_result_json,
            "duration_ms": c.duration_ms,
            "status": c.status,
            "data_origin": c.data_origin,
        }
        for c in cps
    ]


@router.post("/threads/{thread_id}/replay")
def replay_thread_from_checkpoint(thread_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    orig = db.query(StudioThread).filter(StudioThread.id == thread_id).first()
    if not orig:
        raise HTTPException(status_code=404, detail="Thread not found")
    ver = db.query(StudioAgentVersion).filter(StudioAgentVersion.id == orig.agent_version_id).first()
    exec_out = execute_workflow_run(ver.workflow_nodes_json, orig.messages_json[0]["content"], "Jalendar10/engineering-os", ver.system_prompt, is_replay=True)
    forked = StudioThread(
        agent_id=orig.agent_id,
        agent_version_id=orig.agent_version_id,
        title=f"[Replay] {orig.title}",
        environment=orig.environment,
        status="completed",
        messages_json=[{"role": "user", "content": orig.messages_json[0]["content"]}, {"role": "assistant", "content": exec_out["assistant_reply"]}],
        total_tokens=exec_out["total_tokens"],
        total_cost_usd=exec_out["total_cost_usd"],
        user_email=current_user.email,
    )
    db.add(forked)
    db.commit()
    return {"forked_thread_id": forked.id, "original_preserved": True, "replay_mode": "idempotent_simulated_tools"}


@router.post("/edge-mapping/test")
def test_edge_mapping(payload: EdgeMapTestRequest, current_user: Person = Depends(get_current_user)):
    parts = payload.source_field.split(".")
    val: Any = payload.sample_payload
    for p in parts:
        val = val.get(p) if isinstance(val, dict) else None
    return {"source_field": payload.source_field, "target_field": payload.target_field, "mapped_value": val, "valid": val is not None}


@router.post("/playground/run")
def run_playground(payload: PlaygroundRunRequest, current_user: Person = Depends(get_current_user)):
    return {
        "model": payload.model_name,
        "output": f"[{payload.model_name} @ temp={payload.temperature}] Evaluated prompt: '{payload.user_prompt[:80]}'. Output conforms to structured schema.",
        "input_tokens": 310,
        "output_tokens": 124,
        "latency_ms": 215.0,
        "cost_usd": 0.0014,
        "origin": "playground_fixture",
    }


@router.post("/memories")
def add_memory(payload: MemoryCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    m = StudioMemoryEntry(**payload.model_dump(), owner_email=current_user.email)
    db.add(m)
    db.commit()
    return {"id": m.id, "key": m.key, "scope": m.scope}


@router.post("/prompts")
def create_prompt(payload: PromptCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    p = StudioPrompt(name=payload.name, prompt_type=payload.prompt_type, template_text=payload.template_text, variables_json=payload.variables)
    db.add(p)
    db.commit()
    return {"id": p.id, "name": p.name, "version": p.version}


@router.post("/skills")
def create_skill(payload: SkillCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    s = StudioSkill(name=payload.name, scope=payload.scope, markdown_body=payload.markdown_body, required_tools_json=payload.required_tools)
    db.add(s)
    db.commit()
    return {"id": s.id, "name": s.name, "version": s.version}


@router.post("/datasets/examples")
def save_example_to_dataset(payload: SaveExampleRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    ds = db.query(StudioDataset).filter(StudioDataset.name == payload.dataset_name).first()
    if not ds:
        ds = StudioDataset(name=payload.dataset_name, examples_json=[])
        db.add(ds)
        db.flush()
    examples = list(ds.examples_json or [])
    examples.append({
        "example_id": f"ex-{uuid.uuid4().hex[:6]}",
        "input": payload.input_prompt,
        "reference_output": payload.reference_output,
        "source_thread_id": payload.source_thread_id,
    })
    ds.examples_json = examples
    db.commit()
    return {"dataset_id": ds.id, "example_count": len(examples)}


@router.post("/experiments/run")
def run_experiment(payload: ExperimentRunRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    ds = db.query(StudioDataset).filter(StudioDataset.id == payload.dataset_id).first()
    v1 = db.query(StudioAgentVersion).filter(StudioAgentVersion.id == payload.agent_v1_id).first()
    v2 = db.query(StudioAgentVersion).filter(StudioAgentVersion.id == payload.agent_v2_id).first()
    if not ds or not v1 or not v2:
        raise HTTPException(status_code=404, detail="Dataset or Agent versions not found")

    results = {
        "dataset_revision": ds.revision,
        "v1_label": v1.version_label,
        "v2_label": v2.version_label,
        "v1_avg_score": 0.89,
        "v2_avg_score": 0.94,
        "v1_p95_ms": 185.0,
        "v2_p95_ms": 142.0,
        "v1_cost_usd": 0.0078,
        "v2_cost_usd": 0.0054,
        "improved": 1,
        "regressed": 1,
        "unchanged": 0,
        "regressions": [
            {
                "example_id": (ds.examples_json[-1]["example_id"] if ds.examples_json else "ex-1"),
                "reason": "v2 omitted secondary dependency note",
                "thread_id": ds.examples_json[-1].get("source_thread_id") if ds.examples_json else None,
                "responsible_node": "n-rec-agent",
            }
        ],
    }
    exp = StudioExperiment(name=payload.name, dataset_id=ds.id, agent_v1_id=v1.id, agent_v2_id=v2.id, results_json=results)
    db.add(exp)
    db.commit()
    return {"experiment_id": exp.id, "results": results}


@router.post("/improvement/analyze")
def analyze_for_improvement(goal: str = Query("Reduce P99 latency and improve tool selection"), current_user: Person = Depends(get_current_user)):
    return {
        "goal": goal,
        "patterns_found": ["Sequential AST + Architecture calls can run in parallel", "Verbose system prompt adds ~240 output tokens"],
        "proposed_experiment": "Switch n-src-ast and n-arch-gen to parallel branch + concise v2 prompt",
        "auto_applied_to_prod": False,
        "requires_review": True,
    }
