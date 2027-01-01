"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Award,
  Plus,
  FolderOpen,
  Link2,
  Trash2,
  Save,
  Sliders,
} from "lucide-react";
import { PALETTE_TEMPLATES, SIM_SCENARIOS, ScenarioCategory, SimEdge, SimNode, SimScenario } from "@/lib/simScenarios";

function cubicBezierPoint(t: number, x1: number, y1: number, cx1: number, cy1: number, cx2: number, cy2: number, x2: number, y2: number) {
  const mt = 1 - t;
  const x = mt * mt * mt * x1 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x2;
  const y = mt * mt * mt * y1 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y2;
  return { x, y };
}

export function RealtimeSimLabView() {
  const [scenarios, setScenarios] = useState<SimScenario[]>(SIM_SCENARIOS);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("lecture-notes");
  const [showCatalog, setShowCatalog] = useState(false);
  const [catFilter, setCatFilter] = useState<"All" | ScenarioCategory>("All");
  const [catSearch, setCatSearch] = useState("");

  const [nodes, setNodes] = useState<SimNode[]>(SIM_SCENARIOS[0].nodes);
  const [edges, setEdges] = useState<SimEdge[]>(SIM_SCENARIOS[0].edges);
  const [baseUsers, setBaseUsers] = useState<number>(SIM_SCENARIOS[0].baseUsersPerDay);
  const [loadMultiplier, setLoadMultiplier] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [tick, setTick] = useState(0);

  const [leftTab, setLeftTab] = useState<"parts" | "studio" | "challenges">("parts");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(SIM_SCENARIOS[0].nodes[0]?.id || null);
  const [connectSrcId, setConnectSrcId] = useState<string | null>(null);
  const [remediatedIds, setRemediatedIds] = useState<Record<string, boolean>>({});
  const [customTitle, setCustomTitle] = useState("My Custom AI Architecture");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ nodeId: string; offsetX: number; offsetY: number } | null>(null);

  // Load saved custom scenarios from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("eos_custom_sim_scenarios");
      if (raw) {
        const parsed = JSON.parse(raw) as SimScenario[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setScenarios([...SIM_SCENARIOS, ...parsed]);
        }
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => setTick((t) => (t + 1) % 100), 90);
    return () => clearInterval(id);
  }, [isPlaying]);

  function loadScenario(sc: SimScenario) {
    setActiveScenarioId(sc.id);
    setNodes(sc.nodes.map((n) => ({ ...n })));
    setEdges(sc.edges.map((e) => ({ ...e })));
    setBaseUsers(sc.baseUsersPerDay);
    setLoadMultiplier(1);
    setRemediatedIds({});
    setSelectedNodeId(sc.nodes[0]?.id || null);
    setConnectSrcId(null);
    setShowCatalog(false);
  }

  function createBlankStudio() {
    const blank: SimScenario = {
      id: `custom-${Date.now()}`,
      title: customTitle || "Custom Architecture",
      category: "Custom",
      description: "User-designed interactive simulation",
      baseUsersPerDay: 5000,
      nodes: [
        { id: "n-users", label: "Users", sublabel: "Web / Mobile", group: "Front door", x: 60, y: 150, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 50, metricLabel: "Req/sec" },
        { id: "n-app", label: "App Service", sublabel: "API + Logic", group: "Operations", x: 340, y: 150, baseCostUsd: 240, costPerLoadUsd: 60, capacityMultiplier: 6, metricLabel: "vCPU %", remediationLabel: "Scale App Compute", remediationNewCap: 18, remediationNewSub: "Autoscale 16 vCPU", remediationExtraCost: 200 },
      ],
      edges: [{ id: "e-init", source: "n-users", target: "n-app", label: "HTTPS" }],
    };
    loadScenario(blank);
    setLeftTab("studio");
    setShowCatalog(false);
  }

  function saveCurrentAsCustom() {
    const newSc: SimScenario = {
      id: `custom-${Date.now()}`,
      title: customTitle || "Custom Simulation",
      category: "Custom",
      description: "Saved custom simulation architecture",
      baseUsersPerDay: baseUsers,
      nodes,
      edges,
    };
    const customs = [...scenarios.filter((s) => s.category === "Custom"), newSc];
    localStorage.setItem("eos_custom_sim_scenarios", JSON.stringify(customs));
    setScenarios([...SIM_SCENARIOS, ...customs]);
    setActiveScenarioId(newSc.id);
    setSavedNotice("Saved to Scenarios");
    setTimeout(() => setSavedNotice(null), 2200);
  }

  function addPaletteNode(tpl: Omit<SimNode, "id" | "x" | "y">) {
    const id = `n-${Date.now()}`;
    const newNode: SimNode = {
      ...tpl,
      id,
      x: 120 + (nodes.length % 4) * 210,
      y: 60 + Math.floor(nodes.length / 4) * 115,
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  }

  function handleNodeClick(id: string) {
    if (connectSrcId && connectSrcId !== id) {
      const edge: SimEdge = { id: `e-${Date.now()}`, source: connectSrcId, target: id, label: "Flow" };
      setEdges((prev) => [...prev, edge]);
      setConnectSrcId(null);
      return;
    }
    setSelectedNodeId(id);
  }

  function handleMouseDownNode(e: React.MouseEvent, node: SimNode) {
    if (connectSrcId) return;
    if (!svgRef.current) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgPt = pt.matrixTransform(svgRef.current.getScreenCTM()?.inverse());
    dragRef.current = { nodeId: node.id, offsetX: svgPt.x - node.x, offsetY: svgPt.y - node.y };
  }

  function handleMouseMoveSvg(e: React.MouseEvent) {
    if (!dragRef.current || !svgRef.current) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgPt = pt.matrixTransform(svgRef.current.getScreenCTM()?.inverse());
    const nx = Math.max(10, Math.min(920, Math.round((svgPt.x - dragRef.current.offsetX) / 10) * 10));
    const ny = Math.max(10, Math.min(280, Math.round((svgPt.y - dragRef.current.offsetY) / 10) * 10));
    const nid = dragRef.current.nodeId;
    setNodes((prev) => prev.map((n) => (n.id === nid ? { ...n, x: nx, y: ny } : n)));
  }

  function handleMouseUpSvg() {
    dragRef.current = null;
  }

  const computedNodes = nodes.map((n) => {
    const isRem = Boolean(remediatedIds[n.id]);
    const capMult = isRem && n.remediationNewCap ? n.remediationNewCap : n.capacityMultiplier;
    const sub = isRem && n.remediationNewSub ? n.remediationNewSub : n.sublabel;
    const extra = isRem && n.remediationExtraCost ? n.remediationExtraCost : 0;

    const utilPct = Math.min(Math.round((loadMultiplier / Math.max(capMult, 1)) * 100), 145);
    const monthlyCost = Math.round(n.baseCostUsd + n.costPerLoadUsd * (loadMultiplier - 1) + extra);
    const status: "healthy" | "warning" | "overloaded" = utilPct >= 100 ? "overloaded" : utilPct >= 75 ? "warning" : "healthy";
    return { ...n, sublabel: sub, utilPct, monthlyCost, status };
  });

  const totalBill = computedNodes.reduce((s, n) => s + n.monthlyCost, 0);
  const overloadedNodes = computedNodes.filter((n) => n.status === "overloaded");
  const biggestCostNode = [...computedNodes].sort((a, b) => b.monthlyCost - a.monthlyCost)[0];
  const tightestNode = [...computedNodes].sort((a, b) => b.utilPct - a.utilPct)[0];
  const selectedRawNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const challenges = [
    { label: "1. Grow load to ×3", met: loadMultiplier >= 3 },
    { label: "2. Fix first bottleneck at ×3+", met: loadMultiplier >= 3 && overloadedNodes.length === 0 },
    { label: "3. Grow load to ×12", met: loadMultiplier >= 12 },
    { label: "4. Turn every part green at ×12", met: loadMultiplier >= 12 && overloadedNodes.length === 0 },
  ];

  const activeScenarioTitle = scenarios.find((s) => s.id === activeScenarioId)?.title || customTitle;

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] -m-5 bg-slate-950 text-slate-100 overflow-hidden">
      {/* TOP TOOLBAR */}
      <div className="px-4 py-2 border-b border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowCatalog((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 font-semibold inline-flex items-center gap-1.5 text-indigo-300"
          >
            <FolderOpen className="w-3.5 h-3.5" /> {activeScenarioTitle} ({scenarios.length})
          </button>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase text-slate-400">Users/Day</span>
            <input
              type="number"
              value={baseUsers * loadMultiplier}
              onChange={(e) => setLoadMultiplier(Math.max(1, Math.min(20, Math.round((Number(e.target.value) || baseUsers) / Math.max(baseUsers, 1)))))}
              className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase text-slate-400">Load</span>
            <input type="range" min={1} max={20} value={loadMultiplier} onChange={(e) => setLoadMultiplier(Number(e.target.value))} className="w-32 accent-indigo-500 cursor-pointer" />
            <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 font-mono font-bold">×{loadMultiplier}</span>
          </div>

          <div className={`px-3 py-1 rounded-full font-semibold inline-flex items-center gap-1.5 border ${overloadedNodes.length === 0 ? "bg-emerald-950/60 border-emerald-700 text-emerald-300" : "bg-rose-950/60 border-rose-700 text-rose-300"}`}>
            {overloadedNodes.length === 0 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {overloadedNodes.length === 0 ? "Healthy" : `${overloadedNodes.length} Overloaded`} · ${totalBill.toLocaleString()} /mo
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {savedNotice && <span className="text-emerald-300 text-[11px] mr-1">{savedNotice}</span>}
          <button onClick={() => setConnectSrcId(connectSrcId ? null : selectedNodeId)} className={`px-2.5 py-1.5 rounded border inline-flex items-center gap-1 ${connectSrcId ? "bg-amber-500 text-slate-950 border-amber-400 font-semibold" : "bg-slate-800 border-slate-700"}`}>
            <Link2 className="w-3.5 h-3.5" /> {connectSrcId ? "Click Target..." : "Connect Arrow"}
          </button>
          <button onClick={() => setIsPlaying((p) => !p)} className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold inline-flex items-center gap-1">
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {isPlaying ? "Pause" : "Simulate"}
          </button>
          <button onClick={() => { setLoadMultiplier(1); setRemediatedIds({}); }} className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* SCENARIOS CATALOG DRAWER */}
      {showCatalog && (
        <div className="p-4 bg-slate-900 border-b border-slate-700 space-y-3 text-xs shrink-0 max-h-80 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(["All", "GenAI", "Agentic AI", "AI apps", "Machine learning", "Custom"] as const).map((cat) => (
                <button key={cat} onClick={() => setCatFilter(cat)} className={`px-2.5 py-1 rounded ${catFilter === cat ? "bg-indigo-600 text-white" : "bg-slate-950 text-slate-400"}`}>
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={catSearch} onChange={(e) => setCatSearch(e.target.value)} placeholder="Search scenarios..." className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1" />
              <button onClick={createBlankStudio} className="px-3 py-1 rounded bg-emerald-600 text-slate-950 font-semibold inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> New Custom Studio
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {scenarios
              .filter((s) => (catFilter === "All" || s.category === catFilter) && s.title.toLowerCase().includes(catSearch.toLowerCase()))
              .map((sc) => (
                <button key={sc.id} onClick={() => loadScenario(sc)} className={`text-left p-3 rounded-lg border ${activeScenarioId === sc.id ? "bg-indigo-950/60 border-indigo-500" : "bg-slate-950 border-slate-800 hover:border-slate-700"}`}>
                  <div className="flex justify-between font-semibold">
                    <span>{sc.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300">{sc.category}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{sc.description}</div>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* BOTTLENECK & 1-CLICK REMEDIATION BANNER */}
      {overloadedNodes.length > 0 && (
        <div className="px-4 py-2 bg-rose-950/40 border-b border-rose-800/70 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <strong>Bottleneck at ×{loadMultiplier}:</strong> {overloadedNodes.map((n) => `${n.label} (${n.utilPct}%)`).join(", ")}
          </span>
          <div className="flex flex-wrap gap-2">
            {overloadedNodes.map((n) =>
              n.remediationLabel ? (
                <button key={n.id} onClick={() => setRemediatedIds((r) => ({ ...r, [n.id]: true }))} className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold">
                  + {n.remediationLabel}
                </button>
              ) : null
            )}
          </div>
        </div>
      )}

      {/* MAIN BODY */}
      <div className="flex-1 flex overflow-hidden">
        <aside className="w-68 border-r border-slate-800 bg-slate-900/70 flex flex-col shrink-0 w-72">
          <div className="p-2 border-b border-slate-800 grid grid-cols-3 gap-1 text-[11px]">
            <button onClick={() => setLeftTab("parts")} className={`py-1.5 rounded font-medium ${leftTab === "parts" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Parts</button>
            <button onClick={() => setLeftTab("studio")} className={`py-1.5 rounded font-medium ${leftTab === "studio" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Build Own</button>
            <button onClick={() => setLeftTab("challenges")} className={`py-1.5 rounded font-medium ${leftTab === "challenges" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Challenges</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {leftTab === "parts" && (
              <>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1">
                  <div className="flex justify-between"><span className="text-slate-400">Whole bill</span><strong className="text-emerald-300">${totalBill.toLocaleString()}/mo</strong></div>
                  {biggestCostNode && <div className="flex justify-between"><span className="text-slate-400">Biggest cost</span><span>{biggestCostNode.label}</span></div>}
                  {tightestNode && <div className="flex justify-between"><span className="text-slate-400">Closest to full</span><span className={tightestNode.utilPct >= 100 ? "text-rose-400 font-bold" : "text-amber-300"}>{tightestNode.label} · {tightestNode.utilPct}%</span></div>}
                </div>
                {computedNodes.map((n) => (
                  <button key={n.id} onClick={() => setSelectedNodeId(n.id)} className={`w-full text-left p-2 rounded-lg border space-y-1 ${selectedNodeId === n.id ? "bg-indigo-950/50 border-indigo-600" : "bg-slate-950 border-slate-800"}`}>
                    <div className="flex justify-between font-semibold"><span>{n.label}</span><span>${n.monthlyCost}/mo</span></div>
                    <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                      <div className={`h-full ${n.status === "overloaded" ? "bg-rose-500" : n.status === "warning" ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(n.utilPct, 100)}%` }} />
                    </div>
                  </button>
                ))}
              </>
            )}

            {leftTab === "studio" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Add Component to Canvas</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PALETTE_TEMPLATES.map((tpl) => (
                      <button key={tpl.label} onClick={() => addPaletteNode(tpl)} className="text-left px-2 py-1.5 rounded bg-slate-950 hover:bg-indigo-950/60 border border-slate-800 text-[11px]">
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedRawNode && (
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
                    <div className="flex justify-between items-center font-semibold text-indigo-300">
                      <span className="flex items-center gap-1"><Sliders className="w-3 h-3" /> Edit Selected</span>
                      <button onClick={() => { setNodes((ns) => ns.filter((x) => x.id !== selectedRawNode.id)); setEdges((es) => es.filter((e) => e.source !== selectedRawNode.id && e.target !== selectedRawNode.id)); setSelectedNodeId(null); }} className="text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <input value={selectedRawNode.label} onChange={(e) => setNodes((ns) => ns.map((x) => (x.id === selectedRawNode.id ? { ...x, label: e.target.value } : x)))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1" />
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="text-[10px] text-slate-400">Base $/mo</label>
                        <input type="number" value={selectedRawNode.baseCostUsd} onChange={(e) => setNodes((ns) => ns.map((x) => (x.id === selectedRawNode.id ? { ...x, baseCostUsd: Number(e.target.value) || 0 } : x)))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1" />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400">Max Load ×</label>
                        <input type="number" value={selectedRawNode.capacityMultiplier} onChange={(e) => setNodes((ns) => ns.map((x) => (x.id === selectedRawNode.id ? { ...x, capacityMultiplier: Math.max(1, Number(e.target.value) || 1) } : x)))} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1" />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Scenario title..." className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
                  <button onClick={saveCurrentAsCustom} className="w-full py-1.5 rounded bg-emerald-600 text-slate-950 font-semibold inline-flex items-center justify-center gap-1">
                    <Save className="w-3.5 h-3.5" /> Save Custom Simulation
                  </button>
                </div>
              </div>
            )}

            {leftTab === "challenges" && (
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

        {/* CENTER DOTTED CANVAS WITH CURVED ARROWS, ARROWHEADS & DRAGGABLE NODES */}
        <div className="flex-1 overflow-auto p-3 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:18px_18px]">
          <svg
            ref={svgRef}
            viewBox="0 0 1100 360"
            className="w-full h-full min-h-[330px] select-none"
            onMouseMove={handleMouseMoveSvg}
            onMouseUp={handleMouseUpSvg}
            onMouseLeave={handleMouseUpSvg}
          >
            <defs>
              <marker id="sim-arrow-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
              </marker>
              <marker id="sim-arrow-over" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const src = computedNodes.find((n) => n.id === edge.source);
              const tgt = computedNodes.find((n) => n.id === edge.target);
              if (!src || !tgt) return null;
              const isOver = src.status === "overloaded" || tgt.status === "overloaded";
              const x1 = src.x + 165;
              const y1 = src.y + 34;
              const x2 = tgt.x;
              const y2 = tgt.y + 34;
              const dx = Math.max(45, Math.abs(x2 - x1) * 0.45);
              const cx1 = x1 + dx;
              const cy1 = y1;
              const cx2 = x2 - dx;
              const cy2 = y2;
              const pathD = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
              const prog = ((tick * Math.min(loadMultiplier, 5)) % 100) / 100;
              const pt = cubicBezierPoint(prog, x1, y1, cx1, cy1, cx2, cy2, x2, y2);
              const mid = cubicBezierPoint(0.5, x1, y1, cx1, cy1, cx2, cy2, x2, y2);

              return (
                <g key={edge.id}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isOver ? "#f43f5e" : "#6366f1"}
                    strokeWidth="2.2"
                    markerEnd={isOver ? "url(#sim-arrow-over)" : "url(#sim-arrow-ok)"}
                  />
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill={isOver ? "#fb7185" : "#38bdf8"} />
                  <rect x={mid.x - 36} y={mid.y - 16} width="72" height="15" rx="4" fill="#0f172a" fillOpacity="0.88" />
                  <text x={mid.x} y={mid.y - 5} fill="#cbd5e1" fontSize="9" textAnchor="middle">
                    {edge.label}
                  </text>
                </g>
              );
            })}

            {computedNodes.map((n) => {
              const barColor = n.status === "overloaded" ? "#f43f5e" : n.status === "warning" ? "#f59e0b" : "#10b981";
              return (
                <g
                  key={n.id}
                  onMouseDown={(e) => handleMouseDownNode(e, n)}
                  onClick={() => handleNodeClick(n.id)}
                  className="cursor-grab active:cursor-grabbing"
                >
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
                  <text x={n.x + 10} y={n.y + 20} fill="#f8fafc" fontSize="11" fontWeight="700">{n.label.slice(0, 20)}</text>
                  <text x={n.x + 10} y={n.y + 35} fill="#94a3b8" fontSize="9">{n.sublabel.slice(0, 26)}</text>
                  <text x={n.x + 10} y={n.y + 52} fill={barColor} fontSize="9.5" fontWeight="600">
                    ${n.monthlyCost}/mo · {n.utilPct}% {n.status === "overloaded" ? "FULL" : ""}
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
      <div className="h-28 border-t border-slate-800 bg-slate-900/90 px-4 py-2 flex gap-3 overflow-x-auto shrink-0">
        {computedNodes.filter((n) => n.baseCostUsd > 0 || n.costPerLoadUsd > 0).map((n) => (
          <div key={n.id} className="min-w-[185px] bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between text-xs">
            <div className="flex justify-between font-semibold">
              <span className="truncate">{n.label}</span>
              <span className={n.status === "overloaded" ? "text-rose-400" : n.status === "warning" ? "text-amber-300" : "text-emerald-400"}>{n.utilPct}%</span>
            </div>
            <div className="text-[10px] text-slate-400">{n.metricLabel} · ×{loadMultiplier}</div>
            <div className="h-2 bg-slate-900 rounded overflow-hidden">
              <div className={`h-full transition-all ${n.status === "overloaded" ? "bg-rose-500" : n.status === "warning" ? "bg-amber-400" : "bg-indigo-500"}`} style={{ width: `${Math.min(n.utilPct, 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
