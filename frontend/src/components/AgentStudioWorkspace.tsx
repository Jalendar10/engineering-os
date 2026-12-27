"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Play,
  GitBranch,
  MessageSquare,
  Split,
  Plus,
  History,
  Sparkles,
  FileCode2,
  Database,
  Shield,
  Sliders,
  RotateCcw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type StudioSubView = "canvas" | "wizard" | "threads" | "memory" | "prompts" | "skills" | "experiments" | "gateway" | "improve";
type SyncMode = "design" | "code" | "run" | "debug" | "test" | "compare";
type ViewLayout = "graph" | "chat" | "split";

export function AgentStudioWorkspace() {
  const [overview, setOverview] = useState<any | null>(null);
  const [subView, setSubView] = useState<StudioSubView>("canvas");
  const [syncMode, setSyncMode] = useState<SyncMode>("run");
  const [layout, setLayout] = useState<ViewLayout>("split");

  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<any | null>(null);
  const [checkpoints, setCheckpoints] = useState<any[]>([]);

  // Wizard
  const [wizName, setWizName] = useState("Architecture Review Agent");
  const [wizObjective, setWizObjective] = useState("Review GitHub repository and propose architecture improvements");
  const [wizPrompt, setWizPrompt] = useState("Review this repository and cite file/dependency evidence.");

  // Run prompt
  const [runPrompt, setRunPrompt] = useState("Review this GitHub repository and propose an architecture improvement.");
  const [repoName, setRepoName] = useState("Jalendar10/engineering-os");

  // Playground
  const [pgOut, setPgOut] = useState<any | null>(null);
  const [expResult, setExpResult] = useState<any | null>(null);
  const [impResult, setImpResult] = useState<any | null>(null);
  const [edgeTestRes, setEdgeTestRes] = useState<any | null>(null);

  const load = () => {
    apiFetch<any>("/agent-studio/overview").then((ov) => {
      setOverview(ov);
      if (ov.agents.length > 0 && !selectedAgentId) setSelectedAgentId(ov.agents[0].id);
      if (ov.threads.length > 0 && !activeThread) {
        setActiveThread(ov.threads[0]);
        apiFetch<any[]>(`/agent-studio/threads/${ov.threads[0].id}/checkpoints`).then(setCheckpoints);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  if (!overview) return <div className="text-xs text-slate-400">Loading Intelligent Agent Studio...</div>;

  const activeAgent = overview.agents.find((a: any) => a.id === selectedAgentId) || overview.agents[0];
  const activeVersion = activeAgent
    ? overview.versions.find((v: any) => v.id === activeAgent.active_version_id) || overview.versions[0]
    : null;

  async function createWizardAgent() {
    const res = await apiFetch<any>("/agent-studio/agents", {
      method: "POST",
      body: JSON.stringify({
        name: wizName,
        business_objective: wizObjective,
        system_prompt: wizPrompt,
        status: "active",
      }),
    });
    setSelectedAgentId(res.agent_id);
    setSubView("canvas");
    load();
  }

  async function runWorkflow() {
    if (!activeAgent) return;
    const res = await apiFetch<any>(`/agent-studio/agents/${activeAgent.id}/run`, {
      method: "POST",
      body: JSON.stringify({ prompt: runPrompt, repository_name: repoName, environment: "development" }),
    });
    load();
    const cps = await apiFetch<any[]>(`/agent-studio/threads/${res.thread_id}/checkpoints`);
    setCheckpoints(cps);
  }

  async function saveAsDatasetExample() {
    if (!activeThread) return;
    await apiFetch("/agent-studio/datasets/examples", {
      method: "POST",
      body: JSON.stringify({
        dataset_name: "Architecture Review Eval Set",
        input_prompt: activeThread.messages?.[0]?.content || runPrompt,
        reference_output: activeThread.messages?.[1]?.content || "",
        source_thread_id: activeThread.id,
      }),
    });
    load();
  }

  async function runV1VsV2Experiment() {
    if (!activeAgent || overview.datasets.length === 0) return;
    const v1 = overview.versions.find((v: any) => v.agent_id === activeAgent.id);
    const v2 = await apiFetch<any>(`/agent-studio/agents/${activeAgent.id}/versions`, {
      method: "POST",
      body: JSON.stringify({ version_label: "v2", system_prompt: "Be concise and structured (v2)." }),
    });
    const res = await apiFetch<any>("/agent-studio/experiments/run", {
      method: "POST",
      body: JSON.stringify({
        name: "v1 vs v2 Architecture Review",
        dataset_id: overview.datasets[0].id,
        agent_v1_id: v1.id,
        agent_v2_id: v2.version_id,
      }),
    });
    setExpResult(res.results);
    load();
  }

  const wfNodes = activeVersion?.workflow_nodes || [];
  const wfEdges = activeVersion?.workflow_edges || [];
  const selectedNode = wfNodes.find((n: any) => n.id === selectedNodeId) || null;
  const selectedEdge = wfEdges.find((e: any) => e.id === selectedEdgeId) || null;
  const selectedNodeCheckpoint = checkpoints.find((c) => c.node_id === selectedNodeId) || null;

  return (
    <div className="space-y-3">
      {/* TOP STUDIO TOOLBAR */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-indigo-300 flex items-center gap-1.5"><Bot className="w-4 h-4" /> Intelligent Agent Studio</span>
          {activeAgent && (
            <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
              {overview.agents.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
          <div className="flex bg-slate-950 p-0.5 rounded border border-slate-800">
            {(["design", "code", "run", "debug", "test", "compare"] as SyncMode[]).map((m) => (
              <button key={m} onClick={() => setSyncMode(m)} className={`px-2 py-0.5 rounded capitalize text-[11px] ${syncMode === m ? "bg-indigo-600 text-white" : "text-slate-400"}`}>{m}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {[
            ["canvas", "Workflow & Chat"],
            ["wizard", "+ 14-Step Wizard"],
            ["threads", "Threads & Checkpoints"],
            ["memory", "Memory"],
            ["prompts", "Prompts & Playground"],
            ["skills", "Skills (SKILL.md)"],
            ["experiments", "Datasets & Experiments"],
            ["gateway", "Model Gateway"],
            ["improve", "AI Improvement"],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setSubView(id as StudioSubView)} className={`px-2.5 py-1 rounded text-[11px] ${subView === id ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:bg-slate-800"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBVIEW: 14-STEP AGENT CREATION WIZARD */}
      {subView === "wizard" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs max-w-2xl">
          <div className="font-semibold text-sm">14-Step Agent Creation Wizard (Save Draft or Active)</div>
          <div className="grid grid-cols-1 gap-2">
            <input value={wizName} onChange={(e) => setWizName(e.target.value)} placeholder="Step 1: Agent Name" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <input value={wizObjective} onChange={(e) => setWizObjective(e.target.value)} placeholder="Step 2: Business Objective" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <textarea value={wizPrompt} onChange={(e) => setWizPrompt(e.target.value)} rows={3} placeholder="Step 4: System Instructions" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
          </div>
          <button onClick={createWizardAgent} className="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold">Create Agent & Open Workflow</button>
        </div>
      )}

      {/* SUBVIEW: SYNCHRONIZED GRAPH / CHAT / SPLIT WORKSPACE */}
      {subView === "canvas" && (
        <div className="space-y-2">
          {!activeAgent ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-xs space-y-2">
              <div className="font-semibold">No Studio Agents yet</div>
              <button onClick={createWizardAgent} className="px-3 py-1.5 rounded bg-indigo-600 font-semibold">+ Create Architecture Review Agent (Section 30)</button>
            </div>
          ) : (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 flex-1">
                  <input value={runPrompt} onChange={(e) => setRunPrompt(e.target.value)} className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1" />
                  <input value={repoName} onChange={(e) => setRepoName(e.target.value)} className="w-44 bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono" />
                  <button onClick={runWorkflow} className="px-3 py-1 rounded bg-emerald-600 text-slate-950 font-semibold inline-flex items-center gap-1"><Play className="w-3.5 h-3.5" /> Execute</button>
                </div>
                <div className="flex gap-1 bg-slate-950 p-0.5 rounded border border-slate-800">
                  {(["graph", "chat", "split"] as ViewLayout[]).map((l) => (
                    <button key={l} onClick={() => setLayout(l)} className={`px-2 py-0.5 rounded capitalize ${layout === l ? "bg-indigo-600 text-white" : "text-slate-400"}`}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                {(layout === "graph" || layout === "split") && (
                  <div className={`${layout === "split" ? "lg:col-span-7" : "lg:col-span-9"} bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2`}>
                    <div className="text-[11px] text-slate-400">Workflow Graph ({wfNodes.length} nodes · {syncMode} mode · click node or edge)</div>
                    <div className="overflow-x-auto">
                      <svg viewBox="0 0 1400 290" className="w-full h-64 bg-slate-950 rounded-lg border border-slate-800">
                        {wfEdges.map((e: any) => {
                          const s = wfNodes.find((n: any) => n.id === e.source);
                          const t = wfNodes.find((n: any) => n.id === e.target);
                          if (!s || !t) return null;
                          return (
                            <g key={e.id} onClick={() => setSelectedEdgeId(e.id)} className="cursor-pointer">
                              <line x1={s.x + 140} y1={s.y + 24} x2={t.x} y2={t.y + 24} stroke={selectedEdgeId === e.id ? "#fbbf24" : "#6366f1"} strokeWidth="2.5" />
                            </g>
                          );
                        })}
                        {wfNodes.map((n: any) => {
                          const done = checkpoints.some((c) => c.node_id === n.id && c.status === "completed");
                          return (
                            <g key={n.id} onClick={() => setSelectedNodeId(n.id)} className="cursor-pointer">
                              <rect x={n.x} y={n.y} width="140" height="48" rx="8" fill="#0f172a" stroke={selectedNodeId === n.id ? "#818cf8" : done ? "#10b981" : "#334155"} strokeWidth="2" />
                              <text x={n.x + 8} y={n.y + 20} fill="#f8fafc" fontSize="10" fontWeight="600">{n.label.slice(0, 20)}</text>
                              <text x={n.x + 8} y={n.y + 36} fill={done ? "#34d399" : "#94a3b8"} fontSize="9">{done ? "✓ completed" : n.category}</text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>
                )}

                {(layout === "chat" || layout === "split") && (
                  <div className={`${layout === "split" ? "lg:col-span-5" : "lg:col-span-9"} bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2 text-xs max-h-80 overflow-y-auto`}>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-indigo-300">Chat & Execution Cards</span>
                      {activeThread && (
                        <button onClick={saveAsDatasetExample} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px]">Save as Dataset Example</button>
                      )}
                    </div>
                    {activeThread ? (
                      <div className="space-y-2">
                        {activeThread.messages.map((m: any, i: number) => (
                          <div key={i} className={`p-2.5 rounded-lg border ${m.role === "user" ? "bg-indigo-950/40 border-indigo-800" : "bg-slate-950 border-slate-800"}`}>
                            <div className="text-[10px] uppercase text-slate-400 mb-1">{m.role}</div>
                            <pre className="whitespace-pre-wrap font-sans text-xs">{m.content}</pre>
                          </div>
                        ))}
                      </div>
                    ) : <div className="text-slate-500">Click Execute to run the workflow.</div>}
                  </div>
                )}

                {layout === "graph" && (
                  <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs space-y-2">
                    <div className="font-semibold text-slate-400 uppercase text-[11px]">Node / Edge Inspector</div>
                    {selectedNode && (
                      <div className="space-y-1.5">
                        <div className="font-bold">{selectedNode.label}</div>
                        {selectedNodeCheckpoint && (
                          <pre className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] overflow-auto max-h-48">
                            {JSON.stringify({ args: selectedNodeCheckpoint.tool_args, result: selectedNodeCheckpoint.tool_result, duration_ms: selectedNodeCheckpoint.duration_ms }, null, 2)}
                          </pre>
                        )}
                      </div>
                    )}
                    {selectedEdge && (
                      <div className="space-y-1.5">
                        <div className="font-semibold text-amber-300">Edge: {selectedEdge.label}</div>
                        <button
                          onClick={async () => setEdgeTestRes(await apiFetch("/agent-studio/edge-mapping/test", { method: "POST", body: JSON.stringify({ source_field: "repository.name", target_field: "project.repository_name", sample_payload: { repository: { name: repoName } } }) }))}
                          className="px-2 py-1 rounded bg-indigo-600 text-[11px]"
                        >
                          Test Field Mapping
                        </button>
                        {edgeTestRes && <pre className="bg-slate-950 p-2 rounded text-[10px]">{JSON.stringify(edgeTestRes, null, 2)}</pre>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBVIEW: THREADS, CHECKPOINTS & STATE DIFFS */}
      {subView === "threads" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-sm flex items-center gap-1.5"><History className="w-4 h-4 text-indigo-400" /> Stateful Checkpoints & Replay</span>
            {activeThread && (
              <button
                onClick={async () => {
                  await apiFetch(`/agent-studio/threads/${activeThread.id}/replay`, { method: "POST" });
                  load();
                }}
                className="px-3 py-1 rounded bg-indigo-600 font-medium inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Replay (Idempotent Safe)
              </button>
            )}
          </div>
          {(() => {
            const totalMs = Math.max(checkpoints.reduce((acc, cp) => acc + Number(cp.duration_ms || 0), 0), 1);
            let offset = 0;
            return checkpoints.map((c) => {
              const dur = Number(c.duration_ms || 0);
              const startMs = offset;
              offset += dur;
              const leftPct = (startMs / totalMs) * 100;
              const widthPct = Math.max((dur / totalMs) * 100, 3);
              return (
                <div key={c.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between font-semibold">
                    <span>Step {c.step_index + 1}: {c.node_label}</span>
                    <span className="font-mono text-emerald-300">+{startMs.toFixed(0)}ms · {dur}ms · {c.data_origin}</span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded overflow-hidden relative">
                    <div className="absolute top-0 bottom-0 bg-indigo-500 rounded" style={{ left: `${leftPct}%`, width: `${widthPct}%` }} />
                  </div>
                  <pre className="text-[10px] font-mono text-slate-400 overflow-x-auto">{JSON.stringify({ args: c.tool_args, result: c.tool_result }, null, 2)}</pre>
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* SUBVIEW: PROMPTS & PLAYGROUND */}
      {subView === "prompts" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm">Model & Prompt Playground</div>
          <button
            onClick={async () => setPgOut(await apiFetch("/agent-studio/playground/run", { method: "POST", body: JSON.stringify({ model_name: "gemini-2.5-pro", system_prompt: wizPrompt, user_prompt: runPrompt }) }))}
            className="px-3 py-1.5 rounded bg-indigo-600 font-semibold"
          >
            Run Playground Call
          </button>
          {pgOut && <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px]">{JSON.stringify(pgOut, null, 2)}</pre>}
        </div>
      )}

      {/* SUBVIEW: DATASETS & EXPERIMENTS (v1 vs v2) */}
      {subView === "experiments" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-sm">Experiments & Version Comparison (v1 vs v2)</span>
            <button onClick={runV1VsV2Experiment} className="px-3 py-1.5 rounded bg-indigo-600 font-semibold">Run v1 vs v2 Experiment</button>
          </div>
          {expResult && <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px]">{JSON.stringify(expResult, null, 2)}</pre>}
        </div>
      )}

      {/* SUBVIEW: GATEWAY, MEMORY, SKILLS, IMPROVE */}
      {subView === "gateway" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {overview.gateway_configs.map((g: any) => (
            <div key={g.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-semibold text-sm">{g.name}</div>
              <div className="text-slate-400">{g.primary_provider} / {g.primary_model} (Fallback: {g.fallback_model})</div>
              <div className="text-emerald-300">Guardrails: {g.guardrails.join(", ")}</div>
            </div>
          ))}
        </div>
      )}

      {subView === "improve" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm">AI Continuous Improvement Engine</div>
          <button
            onClick={async () => setImpResult(await apiFetch("/agent-studio/improvement/analyze", { method: "POST" }))}
            className="px-3 py-1.5 rounded bg-indigo-600 font-semibold"
          >
            Analyze Historical Traces & Propose Experiment
          </button>
          {impResult && <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px]">{JSON.stringify(impResult, null, 2)}</pre>}
        </div>
      )}

      {(subView === "memory" || subView === "skills") && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs">
          <div className="font-semibold mb-2 capitalize">{subView} Registry</div>
          <pre className="bg-slate-950 p-3 rounded border border-slate-800 font-mono text-[11px]">
            {JSON.stringify(subView === "memory" ? overview.memories : overview.skills, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
