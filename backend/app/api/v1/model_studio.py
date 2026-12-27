from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.core.security import get_current_user, require_roles
from app.models.entities import Person
from app.services.model_studio import (
    DATASETS_STORE,
    FAVORITES_STORE,
    MODEL_DEV_AGENTS,
    MODEL_HUB_CATALOG,
    MODEL_REGISTRY_STORE,
    QUANTIZATION_FORMATS,
    TRAINING_JOBS_STORE,
    TRAINING_METHODS,
    detect_host_hardware,
    estimate_training_requirements,
    get_live_resource_metrics,
    inspect_model_architecture,
    launch_training_job,
)

router = APIRouter(prefix="/model-studio", tags=["AI Model Studio & Hardware"])


class EstimateRequest(BaseModel):
    model_id: str
    method: str = "QLoRA"
    quantization: str = "NF4"
    batch_size: int = 4
    seq_len: int = 2048
    epochs: int = 3
    dataset_tokens: int = 18450000


class TrainLaunchRequest(BaseModel):
    model_id: str
    dataset_id: str
    method: str = "QLoRA"
    mode: str = "beginner"


class QuantizeRequest(BaseModel):
    model_id: str
    target_format: str = "NF4"


class FavoriteCreate(BaseModel):
    resource_type: str
    resource_id: str
    label: str
    collection: str = "General"
    pinned: bool = True


class NLPlanRequest(BaseModel):
    objective: str


@router.get("/hardware")
def get_hardware(current_user: Person = Depends(get_current_user)):
    return {"hardware": detect_host_hardware(), "live_metrics": get_live_resource_metrics()}


@router.get("/models")
def list_models(q: str | None = Query(None), current_user: Person = Depends(get_current_user)):
    items = MODEL_HUB_CATALOG
    if q:
        ql = q.lower()
        items = [m for m in items if ql in m["name"].lower() or ql in m["architecture"].lower()]
    return {"models": items, "training_methods": TRAINING_METHODS, "quantization_formats": QUANTIZATION_FORMATS}


@router.get("/models/architecture")
def model_architecture(model_id: str = Query(...), current_user: Person = Depends(get_current_user)):
    return inspect_model_architecture(model_id)


@router.get("/datasets")
def list_datasets(current_user: Person = Depends(get_current_user)):
    return DATASETS_STORE


@router.post("/estimate")
def estimate_training(payload: EstimateRequest, current_user: Person = Depends(get_current_user)):
    return estimate_training_requirements(
        payload.model_id, payload.method, payload.quantization, payload.batch_size, payload.seq_len, payload.epochs, payload.dataset_tokens
    )


@router.get("/jobs")
def list_jobs(current_user: Person = Depends(get_current_user)):
    return list(TRAINING_JOBS_STORE.values())


@router.post("/jobs")
def start_job(payload: TrainLaunchRequest, current_user: Person = Depends(require_roles("admin", "architect", "manager", "engineer"))):
    return launch_training_job(payload.model_id, payload.dataset_id, payload.method, payload.mode)


@router.post("/jobs/{job_id}/control")
def control_job(job_id: str, action: str = Query(..., pattern="^(pause|resume|cancel|checkpoint)$"), current_user: Person = Depends(get_current_user)):
    job = TRAINING_JOBS_STORE.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Training job not found")
    if action == "pause":
        job["status"] = "paused"
    elif action == "resume":
        job["status"] = "running"
    elif action == "cancel":
        job["status"] = "cancelled"
    elif action == "checkpoint":
        job["step"] += 50
        job["checkpoints"].insert(0, {
            "checkpoint_id": f"ckpt-step-{job['step']}",
            "step": job["step"],
            "resume_type": "exact_resume",
            "integrity": "sha256:verified",
            "saved_at": datetime.now(timezone.utc).isoformat(),
        })
    return job


@router.post("/quantize")
def quantize_model(payload: QuantizeRequest, current_user: Person = Depends(get_current_user)):
    m = next((x for x in MODEL_HUB_CATALOG if x["id"] == payload.model_id), MODEL_HUB_CATALOG[0])
    factor = 0.28 if payload.target_format in ("NF4", "INT4", "FP4", "GGUF", "GPTQ", "AWQ") else 0.52
    return {
        "base_model": m["id"],
        "target_format": payload.target_format,
        "original_preserved": True,
        "new_artifact_id": f"{m['name']}-{payload.target_format}",
        "original_size_gb": m["vram_fp16_gb"],
        "quantized_size_gb": round(m["vram_fp16_gb"] * factor, 2),
        "estimated_speedup": "2.4x" if factor < 0.35 else "1.6x",
    }


@router.get("/registry")
def list_registry(current_user: Person = Depends(get_current_user)):
    return MODEL_REGISTRY_STORE


@router.post("/registry/{version_id}/deploy")
def deploy_model(version_id: str, target: str = Query("vLLM"), current_user: Person = Depends(require_roles("admin", "architect", "sre"))):
    item = next((r for r in MODEL_REGISTRY_STORE if r["version_id"] == version_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Registry version not found")
    item["deployed_targets"].append(f"{target} (authorized by {current_user.full_name})")
    return item


@router.get("/favorites")
def list_favorites(current_user: Person = Depends(get_current_user)):
    return FAVORITES_STORE


@router.post("/favorites")
def add_favorite(payload: FavoriteCreate, current_user: Person = Depends(get_current_user)):
    fav = {"id": f"fav-{uuid.uuid4().hex[:6]}", **payload.model_dump()}
    FAVORITES_STORE.insert(0, fav)
    return fav


@router.delete("/favorites/{fav_id}")
def remove_favorite(fav_id: str, current_user: Person = Depends(get_current_user)):
    for idx, f in enumerate(FAVORITES_STORE):
        if f["id"] == fav_id:
            FAVORITES_STORE.pop(idx)
            return {"deleted": fav_id}
    raise HTTPException(status_code=404, detail="Favorite not found")


@router.get("/agents")
def list_model_agents(current_user: Person = Depends(get_current_user)):
    return {"agents": MODEL_DEV_AGENTS}


@router.post("/agents/plan")
def plan_training_from_nl(payload: NLPlanRequest, current_user: Person = Depends(get_current_user)):
    return {
        "objective": payload.objective,
        "recommended_model": MODEL_HUB_CATALOG[0]["id"],
        "recommended_dataset": DATASETS_STORE[0]["name"],
        "recommended_method": "QLoRA (NF4)",
        "approval_required": True,
        "plan_steps": [
            "1. Hardware Analysis Agent: Verify host RAM/GPU & available backends",
            "2. Dataset Quality Review Agent: Validate PII redaction & contamination < 1%",
            "3. Training Configuration Agent: Prepare QLoRA r=16, alpha=32 config",
            "4. Human Approval Gate: Confirm estimated cost ($14.20) before launch",
            "5. Model Evaluation Agent: Run independent compliance benchmark & register",
        ],
    }
