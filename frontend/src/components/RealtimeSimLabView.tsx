"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause, RotateCcw, Zap, AlertTriangle, CheckCircle2, Layers, Award } from "lucide-react";

interface SimNode {
  id: string;
  label: string;
  sublabel: string;
  group: "Front door" | "AI models" | "Data" | "Operations";
  x: number;
  y: number;
  baseCostUsd: number;
  costPerLoadUsd: number;
  baseUtilPct: number;
  capacityMultiplier: number; // max load multiplier before 100%
  metricLabel: string;
}

interface SimEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

const INITIAL_NODES: SimNode[] = [
  { id: "users", label: "Users", sublabel: "Web & Mobile", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, baseUtilPct: 5, capacityMultiplier: 50, metricLabel: "Requests/sec" },
  { id: "auth", label: "Sign-in & Gateway", sublabel: "Kong / Cognito", group: "Front door", x: 215, y: 145, baseCostUsd: 180, costPerLoadUsd: 42, baseUtilPct: 8, capacityMultiplier: 25, metricLabel: "Auth req/s" },
  { id: "app", label: "Payment & AI App", sublabel: "ECS Fargate (6 vCPU)", group: "Operations", x: 420, y: 145, baseCostUsd: 420, costPerLoadUsd: 95, baseUtilPct: 18, capacityMultiplier: 6, metricLabel: "vCPU running" },
  { id: "guard", label: "Guardrails", sublabel: "PII & Token Policy", group: "AI models", x: 645, y: 45, baseCostUsd: 240, costPerLoadUsd: 180, baseUtilPct: 6, capacityMultiplier: 20, metricLabel: "Text units/s" },
  { id: "llm", label: "LLM Router", sublabel: "Bedrock / Gemini", group: "AI models", x: 865, y: 45, baseCostUsd: 820, costPerLoadUsd: 780, baseUtilPct: 34, capacityMultiplier: 3, metricLabel: "Tokens/day" },
  { id: "db", label: "Ledger & Vectors", sublabel: "PostgreSQL + pgvector", group: "Data", x: 645, y: 245, baseCostUsd: 340, costPerLoadUsd: 85, baseUtilPct: 22, capacityMultiplier: 5, metricLabel: "DB Pool %" },
  { id: "obs", label: "Observability", sublabel: "OTel + LangSmith", group: "Operations", x: 865, y: 245, baseCostUsd: 140, costPerLoadUsd: 28, baseUtilPct: 10, capacityMultiplier: 30, metricLabel: "Spans/sec" },
];

const INITIAL_EDGES: SimEdge[] = [
  { id: "e1", source: "users", target: "auth", label: "HTTPS" },
  { id: "e2", source: "auth", target: "app", label: "JWT + Route" },
  { id: "e3", source: "app", target: "guard", label: "Check Prompt" },
  { id: "e4", source: "guard", target: "llm", label: "Invoke LLM" },
  { id: "e5", source: "app", target: "db", label: "SQL + Vector" },
  { id: "e6", source: "app", target: "obs", label: "OTLP Traces" },
];

export function RealtimeSimLabView() {
  const [usersPerDay, setUsersPerDay] = useState(6000);
  const [loadMultiplier, setLoadMultiplier] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [leftTab, setLeftTab] = useState<"parts" | "challenges">("parts");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("llm");
  const [tick, setTick] = useState(0);

  // Applied remediations
  const [llmMultiRoute, setLlmMultiRoute] = useState(false);
  const [appScaled, setAppScaled] = useState(false);
  const [dbPooled, setDbPooled] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => setTick((t) => (t + 1) % 100), 120);
    return () => clearInterval(id);
  }, [isPlaying]);

  function resetAll() {
    setUsersPerDay(6000);
    setLoadMultiplier(1);
    setLlmMultiRoute(false);
    setAppScaled(false);
    setDbPooled(false);
  }

  function computeNodeState(n: SimNode) {
    let capMult = n.capacityMultiplier;
    let sub = n.sublabel;
    let extraCost = 0;

    if (n.id === "llm" && llmMultiRoute) {
      capMult = 18;
      sub = "Multi-Region + Claude/Gemini Fallback";
      extraCost = 180;
    }
    if (n.id === "app" && appScaled) {
      capMult = 16;
      sub = "ECS Fargate (16 vCPU Autoscale)";
      extraCost = 320;
    }
    if (n.id === "db" && dbPooled) {
      capMult = 18;
      sub = "PgBouncer + Read Replica";
      extraCost = 260;
    }

    const utilPct = Math.min(Math.round((loadMultiplier / capMult) * 100), 145);
    const monthlyCost = Math.round(n.baseCostUsd + n.costPerLoadUsd * (loadMultiplier - 1) + extraCost);
    const status: "healthy" | "warning" | "overloaded" = utilPct >= 100 ? "overloaded" : utilPct >= 75 ? "warning" : "healthy";
    return { ...n, sublabel: sub, utilPct, monthlyCost, status };
  }

  const computedNodes = INITIAL_NODES.map(computeNodeState);
  const totalBill = computedNodes.reduce((s, n) => s + n.monthlyCost, 0);
  const overloadedNodes = computedNodes.filter((n) => n.status === "overloaded");
  const biggestCostNode = [...computedNodes].sort((a, b) => b.monthlyCost - a.monthlyCost)[0];
  const tightestNode = [...computedNodes].sort((a, b) => b.utilPct - a.utilPct)[0];

  const llmNode = computedNodes.find((n) => n.id === "llm")!;
  const appNode = computedNodes.find((n) => n.id === "app")!;
  const dbNode = computedNodes.find((n) => n.id === "db")!;

  const challenges = [
    { label: "1. Grow load to ×3", met: loadMultiplier >= 3 },
    { label: "2. Fix LLM overload at ×3+", met: loadMultiplier >= 3 && llmNode.status !== "overloaded" },
    { label: "3. Grow load to ×12", met: loadMultiplier >= 12 },
    { label: "4. Scale DB & Compute for ×12", met: loadMultiplier >= 12 && appNode.status !== "overloaded" && dbNode.status !== "overloaded" },
    { label: "5. Turn every part green at ×12", met: loadMultiplier >= 12 && overloadedNodes.length === 0 },
  ];
  const challengesDone = challenges.filter((c) => c.met).length;

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] -m-5 bg-slate-950 text-slate-100 overflow-hidden">
      {/* TOP TOOLBAR */}
      <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Users / Day</span>
            <input
              type="number"
              value={usersPerDay * loadMultiplier}
              onChange={(e) => {
                const v = Math.max(1000, Number(e.target.value) || 6000);
                setLoadMultiplier(Math.max(1, Math.min(20, Math.round(v / 6000))));
              }}
              className="w-24 bg-slate-950 border border-slate-700 rounded px-2.5 py-1 font-mono text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Load</span>
            <input
              type="range"
              min={1}
              max={20}
              value={loadMultiplier}
              onChange={(e) => setLoadMultiplier(Number(e.target.value))}
              className="w-36 accent-indigo-500 cursor-pointer"
            />
            <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 font-mono font-bold">
              ×{loadMultiplier}
            </span>
          </div>

          <div
            className={`px-3 py-1 rounded-full font-semibold inline-flex items-center gap-1.5 border ${
              overloadedNodes.length === 0
                ? "bg-emerald-950/60 border-emerald-700 text-emerald-300"
                : "bg-rose-950/60 border-rose-700 text-rose-300"
            }`}
          >
            {overloadedNodes.length === 0 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {overloadedNodes.length === 0 ? "Healthy" : `${overloadedNodes.length} Overloaded`} · ${totalBill.toLocaleString()} /mo
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold inline-flex items-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? "Pause Sim" : "Simulate"}
          </button>
          <button onClick={resetAll} className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* REMEDIATION BANNER WHEN OVERLOADED */}
      {overloadedNodes.length > 0 && (
        <div className="px-4 py-2 bg-rose-950/40 border-b border-rose-800/70 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <strong>Bottleneck Detected at ×{loadMultiplier} load:</strong>{" "}
              {overloadedNodes.map((n) => `${n.label} (${n.utilPct}%)`).join(", ")}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {llmNode.status === "overloaded" && !llmMultiRoute && (
              <button onClick={() => setLlmMultiRoute(true)} className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold">
                + Add Fallback LLM Route
              </button>
            )}
            {appNode.status === "overloaded" && !appScaled && (
              <button onClick={() => setAppScaled(true)} className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold">
                + Scale ECS to 16 vCPU
              </button>
            )}
            {dbNode.status === "overloaded" && !dbPooled && (
              <button onClick={() => setDbPooled(true)} className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold">
                + Enable PgBouncer & Read Replica
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN BODY: LEFT PARTS/CHALLENGES + CENTER CANVAS */}
      <div className="flex-1 flex overflow-hidden">
        <aside className="w-64 border-r border-slate-800 bg-slate-900/70 flex flex-col shrink-0">
          <div className="p-2 border-b border-slate-800 grid grid-cols-2 gap-1 text-xs">
            <button onClick={() => setLeftTab("parts")} className={`py-1.5 rounded font-medium ${leftTab === "parts" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
              Parts
            </button>
            <button onClick={() => setLeftTab("challenges")} className={`py-1.5 rounded font-medium ${leftTab === "challenges" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
              Challenges · {challengesDone}/5
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {leftTab === "parts" ? (
              <>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="flex justify-between"><span className="text-slate-400">Whole bill</span><strong className="text-emerald-300">${totalBill.toLocaleString()}/mo</strong></div>
                  <div className="flex justify-between"><span className="text-slate-400">Biggest cost</span><span>{biggestCostNode.label}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Closest to full</span><span className={tightestNode.utilPct >= 100 ? "text-rose-400 font-bold" : "text-amber-300"}>{tightestNode.label} · {tightestNode.utilPct}%</span></div>
                </div>
                {computedNodes.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNodeId(n.id)}
                    className={`w-full text-left p-2.5 rounded-lg border space-y-1 ${selectedNodeId === n.id ? "bg-indigo-950/50 border-indigo-600" : "bg-slate-950 border-slate-800"}`}
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{n.label}</span>
                      <span>${n.monthlyCost}/mo</span>
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                      <div
                        className={`h-full ${n.status === "overloaded" ? "bg-rose-500" : n.status === "warning" ? "bg-amber-400" : "bg-emerald-400"}`}
                        style={{ width: `${Math.min(n.utilPct, 100)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </>
            ) : (
              <div className="space-y-2">
                {challenges.map((ch) => (
                  <div key={ch.label} className={`p-2.5 rounded-lg border flex items-center gap-2 ${ch.met ? "bg-emerald-950/40 border-emerald-700 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-300"}`}>
                    <Award className={`w-4 h-4 shrink-0 ${ch.met ? "text-emerald-400" : "text-slate-600"}`} />
                    <span>{ch.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER DOTTED CANVAS WITH ANIMATED PACKETS */}
        <div className="flex-1 overflow-auto p-4 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:18px_18px]">
          <svg viewBox="0 0 1070 350" className="w-full h-full min-h-[320px]">
            {INITIAL_EDGES.map((edge) => {
              const src = computedNodes.find((n) => n.id === edge.source)!;
              const tgt = computedNodes.find((n) => n.id === edge.target)!;
              const isOver = src.status === "overloaded" || tgt.status === "overloaded";
              const x1 = src.x + 165;
              const y1 = src.y + 34;
              const x2 = tgt.x;
              const y2 = tgt.y + 34;
              const prog = ((tick * (Math.min(loadMultiplier, 6))) % 100) / 100;
              const px = x1 + (x2 - x1) * prog;
              const py = y1 + (y2 - y1) * prog;
              return (
                <g key={edge.id}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isOver ? "#f43f5e" : "#4f46e5"} strokeWidth="2.2" />
                  <circle cx={px} cy={py} r="4.5" fill={isOver ? "#fb7185" : "#38bdf8"} />
                  <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} fill="#94a3b8" fontSize="9.5" textAnchor="middle">
                    {edge.label}
                  </text>
                </g>
              );
            })}

            {computedNodes.map((n) => {
              const barColor = n.status === "overloaded" ? "#f43f5e" : n.status === "warning" ? "#f59e0b" : "#10b981";
              return (
                <g key={n.id} onClick={() => setSelectedNodeId(n.id)} className="cursor-pointer">
                  <rect
                    x={n.x}
                    y={n.y}
                    width="165"
                    height="68"
                    rx="10"
                    fill="#0f172a"
                    stroke={selectedNodeId === n.id ? "#818cf8" : n.status === "overloaded" ? "#f43f5e" : "#334155"}
                    strokeWidth={selectedNodeId === n.id || n.status === "overloaded" ? 2.5 : 1.5}
                  />
                  <text x={n.x + 10} y={n.y + 20} fill="#f8fafc" fontSize="11" fontWeight="700">{n.label}</text>
                  <text x={n.x + 10} y={n.y + 35} fill="#94a3b8" fontSize="9">{n.sublabel.slice(0, 26)}</text>
                  <text x={n.x + 10} y={n.y + 52} fill={barColor} fontSize="9.5" fontWeight="600">
                    ${n.monthlyCost}/mo · {n.utilPct}% {n.status === "overloaded" ? "OVERLOADED" : ""}
                  </text>
                  <rect x={n.x + 10} y={n.y + 58} width="145" height="4" rx="2" fill="#1e293b" />
                  <rect x={n.x + 10} y={n.y + 58} width={Math.min(145, (n.utilPct / 100) * 145)} height="4" rx="2" fill={barColor} />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* BOTTOM LIVE METRIC STRIP */}
      <div className="h-32 border-t border-slate-800 bg-slate-900/90 px-4 py-2.5 flex gap-3 overflow-x-auto shrink-0">
        {computedNodes.filter((n) => n.id !== "users").map((n) => (
          <div key={n.id} className="min-w-[190px] bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between text-xs">
            <div className="flex justify-between font-semibold">
              <span className="truncate">{n.label}</span>
              <span className={n.status === "overloaded" ? "text-rose-400" : n.status === "warning" ? "text-amber-300" : "text-emerald-400"}>
                {n.utilPct}%
              </span>
            </div>
            <div className="text-[10px] text-slate-400">{n.metricLabel} · ×{loadMultiplier} load</div>
            <div className="h-2 bg-slate-900 rounded overflow-hidden">
              <div
                className={`h-full transition-all ${n.status === "overloaded" ? "bg-rose-500" : n.status === "warning" ? "bg-amber-400" : "bg-indigo-500"}`}
                style={{ width: `${Math.min(n.utilPct, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
