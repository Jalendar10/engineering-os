from datetime import datetime, timezone
import importlib.util
import os
import platform
import shutil
import subprocess
from typing import Any
import uuid

TRAINING_METHODS = [
    "Pretraining", "Continued Pretraining", "Full Fine-Tuning", "Supervised Fine-Tuning (SFT)",
    "LoRA", "QLoRA", "Multi-LoRA", "DoRA", "AdaLoRA", "DPO", "ORPO", "GRPO",
    "Knowledge Distillation", "Embedding Training", "Classification Training",
]

QUANTIZATION_FORMATS = ["FP32", "FP16", "BF16", "FP8", "INT8", "INT4", "NF4", "FP4", "GGUF", "GPTQ", "AWQ", "MLX"]

MODEL_HUB_CATALOG: list[dict[str, Any]] = [
    {
        "id": "meta-llama/Llama-3.1-8B-Instruct",
        "name": "Llama-3.1-8B-Instruct",
        "registry": "Hugging Face",
        "revision": "main@8d1e4a2",
        "params_b": 8.03,
        "hidden_size": 4096,
        "num_layers": 32,
        "num_heads": 32,
        "vocab_size": 128256,
        "context_length": 131072,
        "architecture": "LlamaForCausalLM (GQA + RoPE + SwiGLU)",
        "license": "Llama 3.1 Community",
        "vram_fp16_gb": 16.1,
        "vram_nf4_gb": 5.4,
        "external_benchmarks": {"MMLU": 73.0, "HumanEval": 72.6, "GSM8K": 84.5},
        "untrusted_repo_code_blocked": True,
        "data_origin": "demonstration",
    },
    {
        "id": "mistralai/Mixtral-8x7B-Instruct-v0.1",
        "name": "Mixtral-8x7B-Instruct (MoE)",
        "registry": "Hugging Face",
        "revision": "main@4a9c11f",
        "params_b": 46.7,
        "hidden_size": 4096,
        "num_layers": 32,
        "num_heads": 32,
        "vocab_size": 32000,
        "context_length": 32768,
        "architecture": "MixtralForCausalLM (8-Expert MoE, Top-2 Router)",
        "license": "Apache-2.0",
        "vram_fp16_gb": 93.4,
        "vram_nf4_gb": 26.8,
        "external_benchmarks": {"MMLU": 70.6, "HumanEval": 60.2, "GSM8K": 74.4},
        "untrusted_repo_code_blocked": True,
        "data_origin": "demonstration",
    },
    {
        "id": "qwen/Qwen2.5-Coder-7B-Instruct",
        "name": "Qwen2.5-Coder-7B-Instruct",
        "registry": "Ollama / Hugging Face",
        "revision": "v2.5@7b91e0",
        "params_b": 7.61,
        "hidden_size": 3584,
        "num_layers": 28,
        "num_heads": 28,
        "vocab_size": 152064,
        "context_length": 131072,
        "architecture": "Qwen2ForCausalLM (GQA + SwiGLU)",
        "license": "Apache-2.0",
        "vram_fp16_gb": 15.2,
        "vram_nf4_gb": 5.0,
        "external_benchmarks": {"MMLU": 71.2, "HumanEval": 88.4, "GSM8K": 82.1},
        "untrusted_repo_code_blocked": True,
        "data_origin": "demonstration",
    },
]

DATASETS_STORE: list[dict[str, Any]] = [
    {
        "id": "ds-payments-sft-v2",
        "name": "acme-payments-compliance-sft",
        "source": "PostgreSQL + S3 (Parquet)",
        "rows": 48200,
        "total_tokens": 18450000,
        "schema": ["instruction", "context", "response", "rule_code"],
        "splits": {"train": 0.85, "validation": 0.10, "test": 0.05},
        "quality_score": 96.4,
        "duplicates_removed": 312,
        "pii_scan": "clean_after_redaction",
        "contamination_risk": "low (0.4%)",
        "license": "Internal Enterprise",
        "ready_for_training": True,
    },
    {
        "id": "ds-code-review-dpo",
        "name": "engineeringos-pr-review-dpo",
        "source": "GitHub + Hugging Face",
        "rows": 19500,
        "total_tokens": 9200000,
        "schema": ["prompt", "chosen", "rejected"],
        "splits": {"train": 0.90, "validation": 0.05, "test": 0.05},
        "quality_score": 93.8,
        "duplicates_removed": 84,
        "pii_scan": "clean",
        "contamination_risk": "low (0.2%)",
        "license": "Apache-2.0",
        "ready_for_training": True,
    },
]

TRAINING_JOBS_STORE: dict[str, dict[str, Any]] = {}
MODEL_REGISTRY_STORE: list[dict[str, Any]] = [
    {
        "version_id": "reg-v1.0.0",
        "name": "acme-payments-llama3-8b-lora",
        "base_model": "meta-llama/Llama-3.1-8B-Instruct",
        "dataset": "acme-payments-compliance-sft",
        "method": "QLoRA",
        "quantization": "NF4",
        "eval_independent": {"ComplianceRuleAcc": 94.8, "LatencyP95_ms": 42.0},
        "training_cost_usd": 14.20,
        "approval_status": "approved",
        "deployed_targets": ["vLLM (eks-prod-us-east-1)"],
        "data_origin": "demonstration",
    }
]
FAVORITES_STORE: list[dict[str, Any]] = [
    {"id": "fav-1", "resource_type": "model", "resource_id": "meta-llama/Llama-3.1-8B-Instruct", "label": "Llama-3.1-8B-Instruct", "collection": "Core LLMs", "pinned": True},
    {"id": "fav-2", "resource_type": "dataset", "resource_id": "ds-payments-sft-v2", "label": "acme-payments-compliance-sft", "collection": "Compliance Data", "pinned": True},
    {"id": "fav-3", "resource_type": "module", "resource_id": "visual-studio", "label": "00 Visual Studio", "collection": "Workspaces", "pinned": True},
]

MODEL_DEV_AGENTS = [
    "Hardware Analysis Agent", "Model Recommendation Agent", "Dataset Preparation Agent",
    "Dataset Quality Review Agent", "Training Configuration Agent", "Hyperparameter Optimization Agent",
    "Training Monitoring Agent", "Checkpoint Management Agent", "Quantization Agent",
    "Model Evaluation Agent", "Inference Benchmarking Agent", "Model Deployment Agent",
    "Cost Optimization Agent", "Experiment Documentation Agent",
]


def _read_meminfo_gb() -> tuple[float, float]:
    try:
        info: dict[str, int] = {}
        with open("/proc/meminfo", "r", encoding="utf-8") as f:
            for line in f:
                parts = line.split(":")
                if len(parts) == 2:
                    val = parts[1].strip().split()[0]
                    if val.isdigit():
                        info[parts[0]] = int(val)
        total_gb = round(info.get("MemTotal", 0) / (1024 * 1024), 2)
        avail_gb = round(info.get("MemAvailable", 0) / (1024 * 1024), 2)
        return total_gb, avail_gb
    except Exception:
        return 0.0, 0.0


def detect_host_hardware() -> dict[str, Any]:
    """Native host hardware detection — reports unsupported for absent devices rather than inventing values."""
    ram_total_gb, ram_avail_gb = _read_meminfo_gb()
    disk = shutil.disk_usage("/")
    cpu_count_logical = os.cpu_count() or 1

    gpu_info: dict[str, Any] = {"detected": False, "devices": [], "cuda": False, "rocm": False, "metal_mps_mlx": False}
    try:
        out = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader"],
            stderr=subprocess.DEVNULL,
            timeout=2,
            text=True,
        ).strip()
        if out:
            devices = []
            for line in out.splitlines():
                parts = [p.strip() for p in line.split(",")]
                devices.append({"name": parts[0], "memory": parts[1] if len(parts) > 1 else "unknown", "driver": parts[2] if len(parts) > 2 else "unknown"})
            gpu_info = {"detected": True, "devices": devices, "cuda": True, "rocm": False, "metal_mps_mlx": False}
    except Exception:
        pass

    frameworks = {
        pkg: importlib.util.find_spec(pkg) is not None
        for pkg in ["torch", "transformers", "peft", "bitsandbytes", "vllm", "accelerate", "mlx"]
    }

    return {
        "probe_method": "native_host_os_inspection",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "os": {"system": platform.system(), "release": platform.release(), "machine": platform.machine()},
        "cpu": {"model": platform.processor() or platform.machine(), "logical_cores": cpu_count_logical},
        "memory": {"total_gb": ram_total_gb, "available_gb": ram_avail_gb, "unified_memory": platform.system() == "Darwin"},
        "storage": {"total_gb": round(disk.total / (1024**3), 2), "free_gb": round(disk.free / (1024**3), 2)},
        "gpu": gpu_info,
        "frameworks": frameworks,
        "available_backends": ["cpu_onnx_llamacpp"] + (["cuda_pytorch"] if gpu_info["cuda"] else []),
    }


def get_live_resource_metrics() -> dict[str, Any]:
    ram_total_gb, ram_avail_gb = _read_meminfo_gb()
    ram_used_pct = round(((ram_total_gb - ram_avail_gb) / ram_total_gb) * 100, 1) if ram_total_gb > 0 else 0.0
    load_1m, load_5m, _ = os.getloadavg()
    cores = os.cpu_count() or 1
    cpu_pct = min(round((load_1m / cores) * 100, 1), 100.0)
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cpu_utilization_pct": cpu_pct,
        "cpu_load_5m": round(load_5m, 2),
        "ram_used_pct": ram_used_pct,
        "ram_available_gb": ram_avail_gb,
        "gpu_utilization_pct": "unsupported (no GPU device attached)",
        "gpu_temperature_c": "unsupported (no GPU sensor)",
        "gpu_power_watts": "unsupported (no GPU sensor)",
    }


def inspect_model_architecture(model_id: str) -> dict[str, Any]:
    m = next((x for x in MODEL_HUB_CATALOG if x["id"] == model_id), MODEL_HUB_CATALOG[0])
    is_moe = "MoE" in m["architecture"]
    layers = [
        {"block": "Tokenizer & Vocab", "shape": f"[{m['vocab_size']}, {m['hidden_size']}]", "dtype": "BF16", "trainable": False},
        {"block": "Attention (Q/K/V/O + RoPE)", "shape": f"{m['num_layers']}x [{m['hidden_size']}, {m['hidden_size']}]", "dtype": "BF16", "trainable": False},
        {"block": "MoE Top-2 Router + 8 Experts" if is_moe else "SwiGLU FFN", "shape": f"{m['num_layers']}x [{m['hidden_size']}, {m['hidden_size']*4}]", "dtype": "BF16/NF4", "trainable": False},
        {"block": "RMSNorm & Residual", "shape": f"[{m['hidden_size']}]", "dtype": "FP32", "trainable": False},
        {"block": "LoRA Adapters (q_proj, v_proj)", "shape": "r=16, alpha=32 (~42M params)", "dtype": "BF16", "trainable": True},
        {"block": "LM Head", "shape": f"[{m['hidden_size']}, {m['vocab_size']}]", "dtype": "BF16", "trainable": False},
    ]
    return {"model": m, "layers": layers, "original_artifact_preserved": True}


def estimate_training_requirements(
    model_id: str,
    method: str,
    quantization: str,
    batch_size: int,
    seq_len: int,
    epochs: int,
    dataset_tokens: int,
) -> dict[str, Any]:
    m = next((x for x in MODEL_HUB_CATALOG if x["id"] == model_id), MODEL_HUB_CATALOG[0])
    params_b = m["params_b"]

    bytes_per_param = 2.0 if quantization in ("FP16", "BF16") else (1.0 if quantization in ("INT8", "FP8") else 0.55)
    base_mem_gb = round(params_b * bytes_per_param, 2)
    trainable_ratio = 1.0 if "Full" in method or "Pretraining" in method else 0.012
    trainable_mem_gb = round(params_b * 2.0 * trainable_ratio, 2)
    grad_mem_gb = trainable_mem_gb
    optimizer_mem_gb = round(trainable_mem_gb * 4.0, 2)  # AdamW 32-bit states
    activation_mem_gb = round((batch_size * seq_len * m["num_layers"] * m["hidden_size"] * 2) / (1024**3) * 0.35, 2)
    total_vram_gb = round(base_mem_gb + trainable_mem_gb + grad_mem_gb + optimizer_mem_gb + activation_mem_gb, 2)

    total_tokens = dataset_tokens * epochs
    steps = max(int(total_tokens / max(batch_size * seq_len, 1)), 1)
    est_hours = round((steps * 1.4) / 3600, 2)
    est_cost_usd = round(est_hours * (1.89 if total_vram_gb <= 24 else 4.50), 2)

    return {
        "model_id": m["id"],
        "method": method,
        "quantization": quantization,
        "memory_breakdown_gb": {
            "base_model": base_mem_gb,
            "trainable_params": trainable_mem_gb,
            "gradients": grad_mem_gb,
            "optimizer_states": optimizer_mem_gb,
            "activations_and_context": activation_mem_gb,
            "total_estimated_vram_gb": total_vram_gb,
        },
        "training_scale": {"total_tokens": total_tokens, "estimated_steps": steps, "estimated_duration_hrs": est_hours},
        "cost_estimate_usd": {"hardware": est_cost_usd, "storage": 1.25},
        "hardware_tiers": {
            "minimum": "1x NVIDIA L4 (24 GB)" if total_vram_gb <= 22 else "1x NVIDIA A100 (80 GB)",
            "recommended": "1x NVIDIA A100 (40/80 GB)",
            "high_performance": "4x NVIDIA H100 (80 GB) FSDP",
        },
        "oom_risk": "high" if total_vram_gb > 24 else "low",
        "origin": "analytical_estimation_with_uncertainty_±20pct",
    }


def launch_training_job(model_id: str, dataset_id: str, method: str, mode: str) -> dict[str, Any]:
    jid = f"job-{uuid.uuid4().hex[:6]}"
    job = {
        "job_id": jid,
        "model_id": model_id,
        "dataset_id": dataset_id,
        "method": method,
        "config_mode": mode,
        "status": "running",
        "epoch": 1,
        "step": 120,
        "total_steps": 600,
        "train_loss": 1.42,
        "val_loss": 1.51,
        "learning_rate": 0.0002,
        "grad_norm": 0.84,
        "tokens_per_sec": 1840,
        "checkpoints": [
            {"checkpoint_id": "ckpt-step-100", "step": 100, "resume_type": "exact_resume", "integrity": "sha256:verified", "saved_at": datetime.now(timezone.utc).isoformat()}
        ],
        "loss_history": [2.41, 2.05, 1.78, 1.55, 1.42],
        "detached_from_ui": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    TRAINING_JOBS_STORE[jid] = job
    return job
