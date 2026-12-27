"use client";

import React, { useEffect, useState } from "react";
import {
  Cpu,
  HardDrive,
  Sparkles,
  Database,
  Play,
  Pause,
  Save,
  Layers,
  Star,
  Rocket,
  Sliders,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type StudioTab = "hardware" | "models" | "datasets" | "training" | "quantize" | "registry" | "agents" | "favorites";

export function ModelStudioView({ onFavoriteChanged }: { onFavoriteChanged?: () => void }) {
  const [tab, setTab] = useState<StudioTab>("hardware");
  const [hw, setHw] = useState<any | null>(null);
  const [modelsData, setModelsData] = useState<any | null>(null);
  const [arch, setArch] = useState<any | null>(null);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [registry, setRegistry] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);

  // Estimator & Training state
  const [selectedModel, setSelectedModel] = useState("meta-llama/Llama-3.1-8B-Instruct");
  const [selectedDataset, setSelectedDataset] = useState("ds-payments-sft-v2");
  const [method, setMethod] = useState("QLoRA");
  const [quantFormat, setQuantFormat] = useState("NF4");
  const [configMode, setConfigMode] = useState<"beginner" | "advanced" | "expert">("beginner");
  const [estimate, setEstimate] = useState<any | null>(null);
  const [quantResult, setQuantResult] = useState<any | null>(null);

  // NL Planner
  const [nlObjective, setNlObjective] = useState("Fine-tune Llama-3.1-8B on payment compliance rules using QLoRA");
  const [nlPlan, setNlPlan] = useState<any | null>(null);

  const loadAll = () => {
    apiFetch<any>("/model-studio/hardware").then(setHw);
    apiFetch<any>("/model-studio/models").then(setModelsData);
    apiFetch<any[]>("/model-studio/datasets").then(setDatasets);
    apiFetch<any[]>("/model-studio/jobs").then(setJobs);
    apiFetch<any[]>("/model-studio/registry").then(setRegistry);
    apiFetch<any[]>("/model-studio/favorites").then(setFavorites);
    apiFetch<any>("/model-studio/agents").then((r) => setAgents(r.agents));
  };

  useEffect(() => {
    loadAll();
  }, []);

  async function inspectArch(modelId: string) {
    setSelectedModel(modelId);
    const res = await apiFetch<any>(`/model-studio/models/architecture?model_id=${encodeURIComponent(modelId)}`);
    setArch(res);
  }

  async function runEstimate() {
    const res = await apiFetch<any>("/model-studio/estimate", {
      method: "POST",
      body: JSON.stringify({ model_id: selectedModel, method, quantization: quantFormat, batch_size: 4, seq_len: 2048, epochs: 3, dataset_tokens: 18450000 }),
    });
    setEstimate(res);
  }

  async function startTraining() {
    await apiFetch("/model-studio/jobs", {
      method: "POST",
      body: JSON.stringify({ model_id: selectedModel, dataset_id: selectedDataset, method, mode: configMode }),
    });
    loadAll();
  }

  async function controlJob(jobId: string, action: string) {
    await apiFetch(`/model-studio/jobs/${jobId}/control?action=${action}`, { method: "POST" });
    loadAll();
  }

  async function runQuantize() {
    const res = await apiFetch<any>("/model-studio/quantize", {
      method: "POST",
      body: JSON.stringify({ model_id: selectedModel, target_format: quantFormat }),
    });
    setQuantResult(res);
  }

  async function toggleFavorite(type: string, id: string, label: string) {
    await apiFetch("/model-studio/favorites", {
      method: "POST",
      body: JSON.stringify({ resource_type: type, resource_id: id, label, collection: "Model Studio", pinned: true }),
    });
    loadAll();
    onFavoriteChanged?.();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><Sparkles className="w-5 h-5 text-indigo-400" /> AI Model Studio & Hardware Intelligence</h2>
          <p className="text-xs text-slate-400">Native hardware detection, Model Hub, Architecture Explorer, Dataset Studio, Training Estimator, Quantization, Registry & Favorites</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[11px]">
          {[
            ["hardware", "Hardware & Live"],
            ["models", "Model Hub & Arch"],
            ["datasets", "Datasets"],
            ["training", "Estimator & Train"],
            ["quantize", "Quantize"],
            ["registry", "Registry & Deploy"],
            ["agents", "AI Model Agents"],
            ["favorites", "Favorites"],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id as StudioTab)} className={`px-2.5 py-1 rounded ${tab === id ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "hardware" && hw && (
        <div className="space-y-4 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Probe: <code>{hw.hardware.probe_method}</code></span>
            <button onClick={() => apiFetch<any>("/model-studio/hardware").then(setHw)} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3" /> Refresh Live Metrics
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <div className="text-slate-400 flex items-center gap-1"><Cpu className="w-3.5 h-3.5" /> Host OS & CPU</div>
              <div className="font-semibold mt-1">{hw.hardware.os.system} {hw.hardware.os.machine}</div>
              <div className="text-slate-400">{hw.hardware.cpu.logical_cores} logical cores · Load {hw.live_metrics.cpu_utilization_pct}%</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <div className="text-slate-400">System Memory (RAM)</div>
              <div className="font-semibold mt-1">{hw.hardware.memory.total_gb} GB Total</div>
              <div className="text-slate-400">{hw.live_metrics.ram_available_gb} GB free ({hw.live_metrics.ram_used_pct}% used)</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <div className="text-slate-400 flex items-center gap-1"><HardDrive className="w-3.5 h-3.5" /> Storage</div>
              <div className="font-semibold mt-1">{hw.hardware.storage.total_gb} GB Total</div>
              <div className="text-slate-400">{hw.hardware.storage.free_gb} GB available</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <div className="text-slate-400">GPU / Accelerators</div>
              <div className="font-semibold mt-1">{hw.hardware.gpu.detected ? `${hw.hardware.gpu.devices.length} GPU(s)` : "No GPU Detected"}</div>
              <div className="text-amber-300 text-[11px]">{hw.live_metrics.gpu_utilization_pct}</div>
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="font-semibold mb-2">Detected ML Frameworks & Backends</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(hw.hardware.frameworks).map(([pkg, installed]: [string, any]) => (
                <span key={pkg} className={`px-2.5 py-1 rounded border font-mono ${installed ? "bg-emerald-950 border-emerald-700 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-500"}`}>
                  {pkg}: {installed ? "installed" : "not installed"}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "models" && modelsData && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {modelsData.models.map((m: any) => (
              <div key={m.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div className="font-semibold text-sm">{m.name}</div>
                  <button onClick={() => toggleFavorite("model", m.id, m.name)} className="text-amber-400 hover:text-amber-300" title="Favorite">
                    <Star className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-slate-400">{m.registry} · {m.params_b}B params · {m.license}</div>
                <div className="text-slate-300 font-mono text-[11px]">{m.architecture}</div>
                <div className="text-slate-400">FP16: {m.vram_fp16_gb} GB · NF4: {m.vram_nf4_gb} GB</div>
                <button onClick={() => inspectArch(m.id)} className="w-full mt-2 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-medium inline-flex items-center justify-center gap-1">
                  <Layers className="w-3.5 h-3.5" /> Inspect Architecture
                </button>
              </div>
            ))}
          </div>
          {arch && (
            <div className="bg-slate-900 border border-indigo-700/70 rounded-xl p-4 space-y-2">
              <div className="font-semibold text-indigo-300">Architecture Explorer: {arch.model.name} (Original Artifact Preserved)</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {arch.layers.map((l: any, idx: number) => (
                  <div key={idx} className="bg-slate-950 border border-slate-800 rounded p-2.5 flex justify-between">
                    <span><strong>{l.block}</strong> <span className="text-slate-400">({l.dtype})</span></span>
                    <span className={l.trainable ? "text-emerald-300 font-mono" : "text-slate-400 font-mono"}>{l.shape} {l.trainable ? "· Trainable" : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "datasets" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {datasets.map((d) => (
            <div key={d.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-sm flex items-center gap-1.5"><Database className="w-4 h-4 text-indigo-400" /> {d.name}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">Quality {d.quality_score}%</span>
              </div>
              <div className="text-slate-400">{d.source} · {d.rows.toLocaleString()} rows · {(d.total_tokens / 1e6).toFixed(1)}M tokens</div>
              <div>Schema: <code className="text-indigo-300">{d.schema.join(", ")}</code></div>
              <div className="text-slate-400">PII Scan: {d.pii_scan} · Contamination: {d.contamination_risk} · License: {d.license}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "training" && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-sm flex items-center gap-1.5"><Sliders className="w-4 h-4 text-indigo-400" /> Training Estimator & Launcher</span>
              <div className="flex gap-1 bg-slate-950 p-0.5 rounded border border-slate-800">
                {(["beginner", "advanced", "expert"] as const).map((m) => (
                  <button key={m} onClick={() => setConfigMode(m)} className={`px-2.5 py-1 rounded capitalize ${configMode === m ? "bg-indigo-600 text-white" : "text-slate-400"}`}>{m}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
                {(modelsData?.models || []).map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
                {(modelsData?.training_methods || ["QLoRA", "LoRA", "SFT", "DPO"]).map((m: string) => <option key={m} value={m}>{m}</option>)}
              </select>
              <button onClick={runEstimate} className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 font-medium">Estimate VRAM & Cost</button>
              <button onClick={startTraining} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold inline-flex items-center justify-center gap-1"><Play className="w-3.5 h-3.5" /> Launch Training Job</button>
            </div>

            {estimate && (
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 grid grid-cols-2 md:grid-cols-5 gap-2">
                <div><div className="text-slate-500 text-[10px]">Total VRAM</div><div className="font-bold text-indigo-300">{estimate.memory_breakdown_gb.total_estimated_vram_gb} GB</div></div>
                <div><div className="text-slate-500 text-[10px]">Steps</div><div className="font-semibold">{estimate.training_scale.estimated_steps}</div></div>
                <div><div className="text-slate-500 text-[10px]">Duration</div><div className="font-semibold">{estimate.training_scale.estimated_duration_hrs} hrs</div></div>
                <div><div className="text-slate-500 text-[10px]">Est Cost</div><div className="font-semibold text-emerald-300">${estimate.cost_estimate_usd.hardware}</div></div>
                <div><div className="text-slate-500 text-[10px]">OOM Risk</div><div className="font-semibold uppercase text-amber-300">{estimate.oom_risk}</div></div>
                <div className="col-span-full text-slate-400">Recommended Hardware: {estimate.hardware_tiers.recommended} · Origin: {estimate.origin}</div>
              </div>
            )}
          </div>

          {jobs.map((j) => (
            <div key={j.job_id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-indigo-300 mr-2">{j.job_id}</span>
                  <strong>{j.model_id}</strong> ({j.method} · {j.config_mode})
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 uppercase">{j.status}</span>
                  <button onClick={() => controlJob(j.job_id, "pause")} className="px-2 py-1 rounded bg-slate-800"><Pause className="w-3 h-3" /></button>
                  <button onClick={() => controlJob(j.job_id, "resume")} className="px-2 py-1 rounded bg-slate-800"><Play className="w-3 h-3" /></button>
                  <button onClick={() => controlJob(j.job_id, "checkpoint")} className="px-2 py-1 rounded bg-indigo-600 inline-flex items-center gap-1"><Save className="w-3 h-3" /> Checkpoint</button>
                </div>
              </div>
              <div className="text-slate-400">Step {j.step}/{j.total_steps} · Train Loss: {j.train_loss} · Val Loss: {j.val_loss} · {j.tokens_per_sec} tok/s · Checkpoints: {j.checkpoints.length}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "quantize" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm">Quantization Engine (Original Weights Always Preserved)</div>
          <div className="flex gap-2">
            <select value={quantFormat} onChange={(e) => setQuantFormat(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5">
              {(modelsData?.quantization_formats || ["NF4", "GGUF", "AWQ", "GPTQ", "FP8", "MLX"]).map((q: string) => <option key={q} value={q}>{q}</option>)}
            </select>
            <button onClick={runQuantize} className="px-4 py-1.5 rounded bg-indigo-600 font-semibold">Convert & Compare</button>
          </div>
          {quantResult && (
            <div className="bg-slate-950 border border-slate-800 rounded p-3">
              Artifact: <strong>{quantResult.new_artifact_id}</strong> · Size: {quantResult.original_size_gb} GB → <span className="text-emerald-300">{quantResult.quantized_size_gb} GB</span> · Speedup: {quantResult.estimated_speedup}
            </div>
          )}
        </div>
      )}

      {tab === "registry" && (
        <div className="space-y-3 text-xs">
          {registry.map((r) => (
            <div key={r.version_id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-sm">{r.name} <span className="font-mono text-indigo-300">({r.version_id})</span></div>
                <div className="text-slate-400">Base: {r.base_model} · {r.method}/{r.quantization} · Independent Eval: {JSON.stringify(r.eval_independent)}</div>
                <div className="text-emerald-300 mt-1">Deployed: {r.deployed_targets.join(", ")}</div>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/model-studio/registry/${r.version_id}/deploy?target=Ollama`, { method: "POST" });
                  loadAll();
                }}
                className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold inline-flex items-center gap-1"
              >
                <Rocket className="w-3.5 h-3.5" /> Deploy to Ollama
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "agents" && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="font-semibold text-sm">Natural Language Training Planner</div>
            <div className="flex gap-2">
              <input value={nlObjective} onChange={(e) => setNlObjective(e.target.value)} className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
              <button
                onClick={async () => {
                  const res = await apiFetch<any>("/model-studio/agents/plan", { method: "POST", body: JSON.stringify({ objective: nlObjective }) });
                  setNlPlan(res);
                }}
                className="px-3 py-1.5 rounded bg-indigo-600 font-semibold"
              >
                Generate Training Plan
              </button>
            </div>
            {nlPlan && (
              <div className="bg-slate-950 border border-slate-800 rounded p-3 space-y-1">
                {nlPlan.plan_steps.map((s: string) => <div key={s}>{s}</div>)}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {agents.map((ag) => (
              <div key={ag} className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-medium">{ag}</div>
            ))}
          </div>
        </div>
      )}

      {tab === "favorites" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 text-xs">
          {favorites.map((f) => (
            <div key={f.id} className="p-3 flex items-center justify-between">
              <div>
                <span className="text-amber-400 mr-2">★</span>
                <strong>{f.label}</strong> <span className="text-slate-400">({f.resource_type} · {f.collection})</span>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/model-studio/favorites/${f.id}`, { method: "DELETE" });
                  loadAll();
                  onFavoriteChanged?.();
                }}
                className="text-slate-400 hover:text-rose-400"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
