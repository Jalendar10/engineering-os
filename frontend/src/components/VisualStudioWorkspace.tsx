"use client";

import React, { useEffect, useState } from "react";
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Plus,
  Undo2,
  Redo2,
  ShieldCheck,
  Play,
  Code2,
  CheckSquare,
  Save,
  Sparkles,
  Layers,
  ZoomIn,
  Wrench,
  Activity,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type ExperienceMode = "beginner" | "engineer" | "architect";
type ZoomLevel = "organization" | "system" | "application" | "service" | "function" | "operation";

const ZOOM_LEVELS: ZoomLevel[] = ["organization", "system", "application", "service", "function", "operation"];

const PALETTE_ITEMS = [
  { kind: "aws_ecs", label: "AWS ECS Service", layer: "L3", cost: 1200 },
  { kind: "aws_lambda", label: "AWS Lambda Fn", layer: "L7", cost: 180 },
  { kind: "api_gateway", label: "API Gateway", layer: "L2", cost: 350 },
  { kind: "database", label: "PostgreSQL ERD", layer: "L5", cost: 850 },
  { kind: "ai_agent", label: "Supervisor Agent", layer: "L8", cost: 900 },
  { kind: "vector_db", label: "Vector DB", layer: "L7", cost: 600 },
  { kind: "mcp_server", label: "MCP Server", layer: "L7", cost: 120 },
  { kind: "guardrail", label: "AI Guardrail", layer: "L10", cost: 90 },
];

export function VisualStudioWorkspace() {
  const [projectName, setProjectName] = useState("Global Payments Modernization");
  const [environment, setEnvironment] = useState("production");
  const [version, setVersion] = useState("2.1.0");
  const [mode, setMode] = useState<ExperienceMode>("beginner");
  const [zoom, setZoom] = useState<ZoomLevel>("operation");

  const [layers, setLayers] = useState<any[]>([]);
  const [nodes, setNodes] = useState<any[]>([]);
  const [edges, setEdges] = useState<any[]>([]);
  const [undoStack, setUndoStack] = useState<Array<{ nodes: any[]; edges: any[] }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ nodes: any[]; edges: any[] }>>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [newLayerName, setNewLayerName] = useState("");
  const [bottomTab, setBottomTab] = useState<"validation" | "compiler" | "code" | "terraform" | "quality" | "simulate" | "dod">("validation");

  const [validation, setValidation] = useState<any | null>(null);
  const [compiled, setCompiled] = useState<any | null>(null);
  const [generated, setGenerated] = useState<any | null>(null);
  const [quality, setQuality] = useState<any | null>(null);
  const [simulation, setSimulation] = useState<any | null>(null);
  const [dod, setDod] = useState<any | null>(null);
  const [simScenario, setSimScenario] = useState("10x_traffic");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<any>("/visual-studio/state").then((s) => {
      setProjectName(s.project_name);
      setEnvironment(s.environment);
      setVersion(s.version);
      setLayers(s.layers);
      setNodes(s.nodes);
      setEdges(s.edges);
      if (s.nodes.length > 0) setSelectedNodeId(s.nodes[2]?.id || s.nodes[0].id);
    });
  }, []);

  function pushHistory(nextNodes: any[], nextEdges: any[]) {
    setUndoStack((u) => [...u.slice(-15), { nodes, edges }]);
    setRedoStack([]);
    setNodes(nextNodes);
    setEdges(nextEdges);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { nodes, edges }]);
    setUndoStack((u) => u.slice(0, -1));
    setNodes(prev.nodes);
    setEdges(prev.edges);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { nodes, edges }]);
    setRedoStack((r) => r.slice(0, -1));
    setNodes(next.nodes);
    setEdges(next.edges);
  }

  function toggleLayerVisibility(id: string) {
    setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)));
  }

  function toggleLayerLock(id: string) {
    setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)));
  }

  function addCustomLayer() {
    if (!newLayerName.trim()) return;
    const id = `C${layers.length + 1}`;
    setLayers((ls) => [...ls, { id, name: `${id} ${newLayerName.trim()}`, visible: true, locked: false, group: "Custom", order: ls.length + 1 }]);
    setNewLayerName("");
  }

  function addNodeFromPalette(item: (typeof PALETTE_ITEMS)[0]) {
    const id = `node-${Date.now()}`;
    const newNode = {
      id,
      label: item.label,
      kind: item.kind,
      layer: item.layer,
      zoom_min: "application",
      step_number: nodes.length + 1,
      x: 120 + (nodes.length % 4) * 210,
      y: 80 + Math.floor(nodes.length / 4) * 140,
      owner: "Platform SRE",
      env: environment,
      cost_usd: item.cost,
      beginner_summary: `${item.label} added to layer ${item.layer}.`,
      analogy: "Modular building block in the visual architecture.",
      specs: { created_in_studio: true },
    };
    pushHistory([...nodes, newNode], edges);
    setSelectedNodeId(id);
  }

  function handleNodeClick(nodeId: string) {
    if (connectSourceId && connectSourceId !== nodeId) {
      const newEdge = {
        id: `edge-${Date.now()}`,
        source: connectSourceId,
        target: nodeId,
        label: `${edges.length + 1}. Call`,
        layer: "L3",
      };
      pushHistory(nodes, [...edges, newEdge]);
      setConnectSourceId(null);
      return;
    }
    setSelectedNodeId(nodeId);
  }

  async function saveCanvas() {
    await apiFetch("/visual-studio/save", {
      method: "POST",
      body: JSON.stringify({ project_name: projectName, environment, nodes, edges, layers }),
    });
    setStatusMsg("Canonical canvas saved");
    setTimeout(() => setStatusMsg(null), 2500);
  }

  async function runValidate() {
    const res = await apiFetch<any>("/visual-studio/validate", { method: "POST", body: JSON.stringify({ nodes, edges }) });
    setValidation(res);
    setBottomTab("validation");
  }

  async function runCompile() {
    const res = await apiFetch<any>("/visual-studio/compile", {
      method: "POST",
      body: JSON.stringify({ project_name: projectName, environment, nodes, edges, layers }),
    });
    setCompiled(res);
    setBottomTab("compiler");
  }

  async function runGenerate() {
    const res = await apiFetch<any>("/visual-studio/generate", { method: "POST", body: JSON.stringify({ nodes, language: "python" }) });
    setGenerated(res);
    setBottomTab("terraform");
  }

  async function runQualityTests() {
    const res = await apiFetch<any>("/visual-studio/quality-scores", { method: "POST", body: JSON.stringify({ nodes, edges }) });
    setQuality(res);
    setBottomTab("quality");
  }

  async function runCorrectionLoop() {
    const res = await apiFetch<any>("/visual-studio/correction-loop", { method: "POST", body: JSON.stringify({ nodes, edges }) });
    if (res.updated_nodes) {
      pushHistory(res.updated_nodes, edges);
    }
    setStatusMsg(`Correction Loop: ${res.previous_score} -> ${res.new_score} (${res.applied_fixes.length} fixes)`);
    runValidate();
  }

  async function runSimulation(scenarioOverride?: string) {
    const sc = scenarioOverride || simScenario;
    const res = await apiFetch<any>("/visual-studio/simulate", { method: "POST", body: JSON.stringify({ scenario: sc, nodes }) });
    setSimulation(res);
    setBottomTab("simulate");
  }

  async function runDodCheck() {
    const res = await apiFetch<any>("/visual-studio/dod");
    setDod(res);
    setBottomTab("dod");
  }

  const visibleLayerIds = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const zoomIdx = ZOOM_LEVELS.indexOf(zoom);
  const visibleNodes = nodes.filter((n) => {
    const layerOk = visibleLayerIds.has(n.layer) || n.layer?.startsWith("C");
    const nZoomIdx = ZOOM_LEVELS.indexOf((n.zoom_min as ZoomLevel) || "organization");
    return layerOk && nZoomIdx <= zoomIdx;
  });
  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = edges.filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target));
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] -m-5 bg-slate-950 text-slate-100 overflow-hidden">
      {/* TOP TOOLBAR */}
      <div className="px-3 py-2 border-b border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-indigo-300">{projectName}</span>
          <select value={environment} onChange={(e) => setEnvironment(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
            <option value="production">production</option>
            <option value="staging">staging</option>
            <option value="development">development</option>
          </select>
          <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-[10px]">v{version}</span>

          <div className="flex bg-slate-950 p-0.5 rounded border border-slate-800">
            {(["beginner", "engineer", "architect"] as ExperienceMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded capitalize text-[11px] font-medium ${mode === m ? "bg-indigo-600 text-white" : "text-slate-400"}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {statusMsg && <span className="text-[11px] text-emerald-300 mr-2">{statusMsg}</span>}
          <button onClick={handleUndo} disabled={undoStack.length === 0} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40" title="Undo"><Undo2 className="w-3.5 h-3.5" /></button>
          <button onClick={handleRedo} disabled={redoStack.length === 0} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40" title="Redo"><Redo2 className="w-3.5 h-3.5" /></button>
          <button onClick={saveCanvas} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Save className="w-3.5 h-3.5" /> Save</button>
          <button onClick={runValidate} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Validate</button>
          <button onClick={() => runSimulation()} className="px-2.5 py-1 rounded bg-amber-600 text-slate-950 font-semibold inline-flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> Simulate</button>
          <button onClick={runCompile} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> Compile Spec</button>
          <button onClick={runGenerate} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Code2 className="w-3.5 h-3.5" /> Code & TF</button>
          <button onClick={runQualityTests} className="px-2.5 py-1 rounded bg-emerald-600 text-slate-950 font-semibold inline-flex items-center gap-1"><Play className="w-3.5 h-3.5" /> 12-Score Tests</button>
          <button onClick={runDodCheck} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><CheckSquare className="w-3.5 h-3.5" /> DoD</button>
        </div>
      </div>

      {/* MIDDLE 3-PANE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: Layers & Palette */}
        <aside className="w-60 border-r border-slate-800 bg-slate-900/60 overflow-y-auto p-3 space-y-4 shrink-0">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Multilayer Engine (L1–L15)</div>
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {layers.map((l) => (
                <div key={l.id} className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-slate-950 border border-slate-800">
                  <span className={`truncate ${l.visible ? "text-slate-200" : "text-slate-500"}`}>{l.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => toggleLayerVisibility(l.id)} className="text-slate-400 hover:text-indigo-300">
                      {l.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button onClick={() => toggleLayerLock(l.id)} className="text-slate-400 hover:text-amber-300">
                      {l.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-1 mt-2">
              <input value={newLayerName} onChange={(e) => setNewLayerName(e.target.value)} placeholder="Custom layer..." className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]" />
              <button onClick={addCustomLayer} className="px-2 py-1 rounded bg-indigo-600 text-[11px]"><Plus className="w-3 h-3" /></button>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Component Palette (Click to Add)</div>
            <div className="grid grid-cols-1 gap-1.5">
              {PALETTE_ITEMS.map((item) => (
                <button
                  key={item.kind}
                  onClick={() => addNodeFromPalette(item)}
                  className="text-left px-2.5 py-1.5 rounded bg-slate-950 hover:bg-indigo-950/60 border border-slate-800 hover:border-indigo-600 text-[11px] flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  <span className="text-[10px] text-slate-500">{item.layer}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER WORKSPACE: Infinite Multilayer Canvas + Semantic Zoom */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-950 relative">
          <div className="px-3 py-1.5 border-b border-slate-800/80 bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <ZoomIn className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-slate-400 mr-1">Semantic Zoom:</span>
              {ZOOM_LEVELS.map((z) => (
                <button
                  key={z}
                  onClick={() => setZoom(z)}
                  className={`px-2 py-0.5 rounded capitalize ${zoom === z ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"}`}
                >
                  {z}
                </button>
              ))}
            </div>
            <button
              onClick={() => setConnectSourceId(connectSourceId ? null : selectedNodeId)}
              className={`px-2.5 py-0.5 rounded border ${connectSourceId ? "bg-amber-600 text-slate-950 border-amber-500 font-semibold" : "bg-slate-900 border-slate-700 text-slate-300"}`}
            >
              {connectSourceId ? "Click Target Node to Connect..." : "Connect Selected Node"}
            </button>
          </div>

          <div className="flex-1 overflow-auto p-3">
            <svg viewBox="0 0 1120 360" className="w-full h-full min-h-[300px] bg-slate-950 rounded-xl border border-slate-800">
              <defs>
                <marker id="vs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                </marker>
              </defs>
              {visibleEdges.map((edge) => {
                const src = visibleNodes.find((n) => n.id === edge.source);
                const tgt = visibleNodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;
                return (
                  <g key={edge.id}>
                    <line x1={src.x + 170} y1={src.y + 32} x2={tgt.x} y2={tgt.y + 32} stroke="#4f46e5" strokeWidth="2" markerEnd="url(#vs-arrow)" />
                    <text x={(src.x + 170 + tgt.x) / 2} y={(src.y + tgt.y) / 2 + 24} fill="#94a3b8" fontSize="10" textAnchor="middle">
                      {edge.label}
                    </text>
                  </g>
                );
              })}

              {visibleNodes.map((n) => (
                <g key={n.id} onClick={() => handleNodeClick(n.id)} className="cursor-pointer">
                  <rect
                    x={n.x}
                    y={n.y}
                    width="170"
                    height="64"
                    rx="10"
                    fill="#0f172a"
                    stroke={selectedNodeId === n.id ? "#818cf8" : "#334155"}
                    strokeWidth={selectedNodeId === n.id ? 2.5 : 1.5}
                  />
                  {mode === "beginner" && n.step_number && (
                    <circle cx={n.x + 14} cy={n.y + 14} r="9" fill="#4f46e5" />
                  )}
                  {mode === "beginner" && n.step_number && (
                    <text x={n.x + 14} y={n.y + 18} fill="#fff" fontSize="10" fontWeight="700" textAnchor="middle">
                      {n.step_number}
                    </text>
                  )}
                  <text x={n.x + (mode === "beginner" ? 28 : 12)} y={n.y + 24} fill="#f8fafc" fontSize="11" fontWeight="600">
                    {n.label.slice(0, 21)}
                  </text>
                  <text x={n.x + 12} y={n.y + 44} fill="#94a3b8" fontSize="9.5">
                    {n.layer} · {n.kind} · ${n.cost_usd || 0}/mo
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* RIGHT INSPECTOR */}
        <aside className="w-80 border-l border-slate-800 bg-slate-900/70 overflow-y-auto p-3.5 space-y-3 text-xs shrink-0">
          <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
            Component Inspector ({mode} mode)
          </div>
          {selectedNode ? (
            <div className="space-y-3">
              <div>
                <div className="text-sm font-bold text-slate-100">{selectedNode.label}</div>
                <div className="text-[11px] text-indigo-300">{selectedNode.kind} · Layer {selectedNode.layer} · Owner: {selectedNode.owner}</div>
              </div>

              {mode === "beginner" && (
                <div className="bg-indigo-950/40 border border-indigo-800/70 rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-indigo-300 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> Plain-Language Explanation</div>
                  <p className="text-slate-200 leading-relaxed">{selectedNode.beginner_summary}</p>
                  {selectedNode.analogy && <p className="text-[11px] text-slate-400 italic">Analogy: {selectedNode.analogy}</p>}
                </div>
              )}

              {selectedNode.ecs_details && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="font-semibold text-amber-300">AWS ECS Service Drill-Down</div>
                  <div>Cluster: <code>{selectedNode.ecs_details.cluster}</code></div>
                  <div>Task Def: <code>{selectedNode.ecs_details.task_definition}</code></div>
                  <div>Containers: {selectedNode.ecs_details.containers.join(", ")}</div>
                  <div>Endpoints: {selectedNode.ecs_details.endpoints.join(", ")}</div>
                  <div>Rules: {selectedNode.ecs_details.business_rules.join(", ")}</div>
                  <div>P95: {selectedNode.ecs_details.p95_ms}ms · CPU: {selectedNode.ecs_details.cpu_pct}%</div>
                </div>
              )}

              {selectedNode.lambda_details && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="font-semibold text-amber-300">AWS Lambda Drill-Down</div>
                  <div>Trigger: {selectedNode.lambda_details.trigger}</div>
                  <div>Handler: <code>{selectedNode.lambda_details.handler}</code></div>
                  <div>Timeout: {selectedNode.lambda_details.timeout_sec}s · Mem: {selectedNode.lambda_details.memory_mb}MB</div>
                  <div>Cold Start P95: {selectedNode.lambda_details.cold_start_p95_ms}ms</div>
                  <div>Guardrails: {selectedNode.lambda_details.guardrails.join(", ")}</div>
                  <div>Cost/Invoke: ${selectedNode.lambda_details.invocation_cost_usd}</div>
                </div>
              )}

              {selectedNode.erd && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
                  <div className="font-semibold text-emerald-300">ERD Table: {selectedNode.erd.table}</div>
                  {selectedNode.erd.columns.map((c: any) => (
                    <div key={c.name} className="flex justify-between font-mono text-[11px]">
                      <span>{c.name}</span>
                      <span className="text-slate-400">{c.type} {c.key}</span>
                    </div>
                  ))}
                  {mode !== "beginner" && (
                    <pre className="text-[10px] text-slate-300 bg-slate-900 p-2 rounded overflow-x-auto">{selectedNode.erd.sql_ddl}</pre>
                  )}
                </div>
              )}

              {mode !== "beginner" && selectedNode.code_snippet && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="font-semibold text-indigo-300">Source Code Logic</div>
                  <pre className="text-[10px] font-mono text-slate-300 overflow-x-auto">{selectedNode.code_snippet}</pre>
                </div>
              )}
            </div>
          ) : (
            <div className="text-slate-500">Select a component on the canvas.</div>
          )}
        </aside>
      </div>

      {/* BOTTOM PANEL */}
      <div className="h-52 border-t border-slate-800 bg-slate-900/90 flex flex-col shrink-0">
        <div className="px-3 py-1.5 border-b border-slate-800 flex items-center gap-2 text-[11px] overflow-x-auto">
          {[
            ["validation", "Validation & Score"],
            ["compiler", "Design Compiler (IR & Spec)"],
            ["code", "Code Intelligence & Diff"],
            ["terraform", "Terraform Plan & HCL"],
            ["quality", "12-Score Quality & Correction"],
            ["simulate", "What-If Simulation"],
            ["dod", "Definition of Done"],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setBottomTab(id as any)}
              className={`px-2.5 py-1 rounded ${bottomTab === id ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:bg-slate-800"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3 text-xs">
          {bottomTab === "validation" && (
            validation ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Design Score: <span className="text-emerald-300 text-sm">{validation.score}/100</span> ({validation.classification})</span>
                  {validation.deductions.length > 0 && (
                    <button onClick={runCorrectionLoop} className="px-2.5 py-1 rounded bg-amber-600 text-slate-950 font-semibold inline-flex items-center gap-1">
                      <Wrench className="w-3 h-3" /> Run Automatic Correction Loop
                    </button>
                  )}
                </div>
                {validation.deductions.map((d: any, idx: number) => (
                  <div key={idx} className="bg-slate-950 border border-slate-800 rounded p-2">
                    <strong className="text-amber-300">{d.failed_rule}</strong> on <code>{d.affected_component}</code>: {d.explanation} — <em>Fix: {d.recommended_correction}</em>
                  </div>
                ))}
                {validation.deductions.length === 0 && <div className="text-emerald-300">All validation rules passed with zero deductions.</div>}
              </div>
            ) : <div className="text-slate-400">Click <strong>Validate</strong> in the top toolbar to run the Design Validation Engine.</div>
          )}

          {bottomTab === "compiler" && (
            compiled ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <pre className="bg-slate-950 border border-slate-800 rounded p-2 font-mono text-[10px] overflow-auto max-h-36">{JSON.stringify(compiled.intermediate_representation, null, 2)}</pre>
                <pre className="bg-slate-950 border border-slate-800 rounded p-2 font-sans text-[11px] whitespace-pre-wrap overflow-auto max-h-36">{compiled.markdown_spec}</pre>
              </div>
            ) : <div className="text-slate-400">Click <strong>Compile Spec</strong> to generate canonical JSON IR and Markdown Spec.</div>
          )}

          {bottomTab === "code" && (
            generated ? (
              <div className="space-y-2">
                <div className="text-slate-300">Supported Languages: {generated.ast_summary.supported_languages.join(", ")} · Unresolved dynamic calls: {generated.ast_summary.unresolved_dynamic_calls}</div>
                <pre className="bg-slate-950 border border-slate-800 rounded p-2 font-mono text-[11px] text-emerald-300 overflow-x-auto">{generated.code_diff}</pre>
              </div>
            ) : <div className="text-slate-400">Click <strong>Code & TF</strong> to analyze AST and generate reviewable code diffs.</div>
          )}

          {bottomTab === "terraform" && (
            generated ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded p-2 space-y-1">
                  <div className="font-semibold text-indigo-300">Plan: +{generated.terraform_plan.create_count} create, ~{generated.terraform_plan.modify_count} modify, -{generated.terraform_plan.destroy_count} destroy</div>
                  {generated.terraform_plan.resources.map((r: any, i: number) => (
                    <div key={i} className="font-mono text-[11px]">+ {r.resource} (${r.monthly_est_usd}/mo)</div>
                  ))}
                </div>
                <pre className="bg-slate-950 border border-slate-800 rounded p-2 font-mono text-[10px] overflow-auto max-h-36">{generated.terraform_hcl}</pre>
              </div>
            ) : <div className="text-slate-400">Click <strong>Code & TF</strong> to generate Terraform HCL and resource plan.</div>
          )}

          {bottomTab === "quality" && (
            quality ? (
              <div className="space-y-2">
                <div className="font-semibold">Overall Readiness: <span className="text-emerald-300">{quality.overall_readiness}%</span> · Tests: {quality.test_counts.passed} passed, {quality.test_counts.not_executed} not executed (never counted as passed)</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {quality.dimensions.map((d: any) => (
                    <div key={d.name} className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 flex justify-between">
                      <span className="truncate">{d.name}</span>
                      <span className="font-semibold text-emerald-300">{d.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : <div className="text-slate-400">Click <strong>12-Score Tests</strong> to evaluate all 12 quality dimensions.</div>
          )}

          {bottomTab === "simulate" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <select value={simScenario} onChange={(e) => { setSimScenario(e.target.value); runSimulation(e.target.value); }} className="bg-slate-950 border border-slate-700 rounded px-2 py-1">
                  <option value="10x_traffic">10x Transaction Growth</option>
                  <option value="db_unavailable">Database Unavailability</option>
                  <option value="ai_provider_outage">AI Provider Outage</option>
                  <option value="region_failure">Region Failure</option>
                </select>
                <span className="text-slate-400">What-If Architectural Prediction</span>
              </div>
              {simulation && (
                <div className="bg-slate-950 border border-slate-800 rounded p-2.5 grid grid-cols-2 md:grid-cols-5 gap-2">
                  <div><div className="text-slate-500 text-[10px]">Predicted P95</div><div className="font-semibold">{simulation.predicted_p95_ms}ms</div></div>
                  <div><div className="text-slate-500 text-[10px]">Availability</div><div className="font-semibold">{simulation.predicted_availability_pct}%</div></div>
                  <div><div className="text-slate-500 text-[10px]">Throughput</div><div className="font-semibold">{simulation.predicted_throughput_rps} rps</div></div>
                  <div><div className="text-slate-500 text-[10px]">Predicted Cost</div><div className="font-semibold">${simulation.predicted_cost_usd}/mo</div></div>
                  <div><div className="text-slate-500 text-[10px]">Confidence</div><div className="text-amber-300">{simulation.confidence}</div></div>
                  <div className="col-span-full text-slate-300">Bottleneck: {simulation.bottleneck}</div>
                </div>
              )}
            </div>
          )}

          {bottomTab === "dod" && (
            dod ? (
              <div className="space-y-1.5">
                <div className="font-semibold">Definition of Done: {dod.met_count}/{dod.total_count} Conditions Met ({dod.ready_for_production ? "READY" : "BLOCKED"})</div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
                  {dod.conditions.map((c: any) => (
                    <div key={c.condition} className={`px-2 py-1 rounded border text-[11px] ${c.met ? "bg-emerald-950/40 border-emerald-800 text-emerald-300" : "bg-rose-950/40 border-rose-800 text-rose-300"}`}>
                      {c.met ? "✓" : "✗"} {c.condition}
                    </div>
                  ))}
                </div>
              </div>
            ) : <div className="text-slate-400">Click <strong>DoD</strong> to evaluate production readiness gates.</div>
          )}
        </div>
      </div>
    </div>
  );
}
