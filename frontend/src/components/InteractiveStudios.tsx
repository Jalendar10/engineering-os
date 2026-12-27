"use client";

import React, { useEffect, useState } from "react";
import { Play, AlertTriangle, CheckCircle2, Layers, Database, Activity, ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api";

// ==========================================
// MODULE 02: Business Logic & Rule Simulator
// ==========================================
export function BusinessLogicView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [rules, setRules] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [selectedRule, setSelectedRule] = useState<any | null>(null);
  const [amountUsd, setAmountUsd] = useState("15000");
  const [riskScore, setRiskScore] = useState("0.72");
  const [simResult, setSimResult] = useState<any | null>(null);
  const [diagnostics, setDiagnostics] = useState<any | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newPurpose, setNewPurpose] = useState("");
  const [newExpr, setNewExpr] = useState("");

  const loadRules = () => {
    Promise.all([apiFetch<any[]>("/business-rules"), apiFetch<any[]>("/requirements")]).then(([r, rq]) => {
      setRules(r);
      setReqs(rq);
      if (r.length > 0 && !selectedRule) setSelectedRule(r[0]);
    });
  };

  useEffect(() => {
    loadRules();
  }, []);

  async function runDiagnostics() {
    const res = await apiFetch<any>("/business-rules/diagnostics");
    setDiagnostics(res);
  }

  async function createRule() {
    if (!newCode.trim() || !newName.trim()) return;
    await apiFetch("/business-rules", {
      method: "POST",
      body: JSON.stringify({
        rule_code: newCode,
        name: newName,
        business_purpose: newPurpose,
        expression: newExpr,
        decision_table: [{ when: { amount_usd: { gte: 5000 } }, then: { decision: "REVIEW" } }],
      }),
    });
    setShowCreate(false);
    setNewCode("");
    setNewName("");
    setNewPurpose("");
    setNewExpr("");
    loadRules();
  }

  async function runSimulation() {
    if (!selectedRule) return;
    const res = await apiFetch<any>(`/business-rules/${selectedRule.id}/simulate`, {
      method: "POST",
      body: JSON.stringify({
        inputs: {
          amount_usd: Number(amountUsd),
          risk_score: Number(riskScore),
          estimated_tokens: Number(amountUsd),
          contains_pii: false,
        },
      }),
    });
    setSimResult(res);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Business Logic Registry & Rule Simulator</h2>
          <p className="text-xs text-slate-400">Centralized requirements, decision tables, what-if simulation, conflict detection, and production impact</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={runDiagnostics} className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium">
            Detect Conflicts & Duplicates
          </button>
          <button onClick={() => setShowCreate((v) => !v)} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium">
            + New Business Rule
          </button>
        </div>
      </div>

      {diagnostics && (
        <div className="bg-slate-900 border border-indigo-800/70 rounded-xl p-3 text-xs flex items-center justify-between">
          <span>
            Diagnostics Complete: <strong>{diagnostics.conflicts.length}</strong> conflicts, <strong>{diagnostics.duplicates.length}</strong> duplicate expressions detected across {rules.length} rules.
          </span>
          <button onClick={() => setDiagnostics(null)} className="text-slate-400 hover:text-slate-200">Dismiss</button>
        </div>
      )}

      {showCreate && (
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Rule Code (e.g. BR-PAY-305)" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Rule Name" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
          <input value={newPurpose} onChange={(e) => setNewPurpose(e.target.value)} placeholder="Business Purpose" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
          <input value={newExpr} onChange={(e) => setNewExpr(e.target.value)} placeholder="Expression (e.g. amount_usd >= 5000)" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5 font-mono" />
          <div className="md:col-span-2 flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded bg-slate-800">Cancel</button>
            <button onClick={createRule} className="px-3 py-1.5 rounded bg-indigo-600 font-medium">Save Rule</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Business Rules ({rules.length})</div>
          {rules.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setSelectedRule(r);
                setSimResult(null);
              }}
              className={`w-full text-left p-3 rounded-lg border text-xs transition ${
                selectedRule?.id === r.id
                  ? "bg-indigo-950/60 border-indigo-600 text-slate-100"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{r.rule_code}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  v{r.version}
                </span>
              </div>
              <div className="mt-1 font-medium">{r.name}</div>
              <div className="mt-1 text-[11px] text-slate-400">{r.execution_count.toLocaleString()} prod executions · {r.avg_latency_ms}ms avg</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          {selectedRule && (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-semibold">{selectedRule.rule_code}: {selectedRule.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{selectedRule.business_purpose}</div>
                </div>
                <button
                  onClick={() => onInspectEntity(selectedRule.id, selectedRule.rule_code)}
                  className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300"
                >
                  Graph Impact
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Decision Table</div>
                <div className="space-y-1.5">
                  {(selectedRule.decision_table || []).map((row: any, idx: number) => (
                    <div key={idx} className="text-xs font-mono bg-slate-900/80 px-2.5 py-1.5 rounded flex items-center justify-between">
                      <span className="text-amber-300">WHEN {JSON.stringify(row.when)}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500 mx-2 shrink-0" />
                      <span className="text-emerald-300">THEN {JSON.stringify(row.then)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-3">
                <div className="text-xs font-semibold text-indigo-300">What-If Rule Simulation</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">amount_usd / estimated_tokens</label>
                    <input
                      value={amountUsd}
                      onChange={(e) => setAmountUsd(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">risk_score (0.0 - 1.0)</label>
                    <input
                      value={riskScore}
                      onChange={(e) => setRiskScore(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <button
                  onClick={runSimulation}
                  className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Run Simulation & Impact Check
                </button>

                {simResult && (
                  <div className="p-3 rounded bg-slate-900 border border-indigo-800/70 text-xs space-y-1.5">
                    <div className="font-semibold text-emerald-300">
                      Outcome: {JSON.stringify(simResult.final_outcome)}
                    </div>
                    <div className="text-slate-400">
                      Conflict Detected: {simResult.conflict_detected ? "YES" : "No"} · Production Entities Impacted:{" "}
                      <span className="text-indigo-300 font-semibold">{simResult.impact_summary?.total_impacted ?? 0}</span>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Requirements Registry</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {reqs.map((rq) => (
            <div key={rq.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-indigo-300">{rq.req_code}</span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] uppercase">{rq.req_type} · {rq.priority}</span>
              </div>
              <div className="text-sm font-medium">{rq.title}</div>
              <div className="text-xs text-slate-400">{rq.description}</div>
              <div className="text-[11px] text-emerald-400 pt-1">
                Linked Tests: {rq.linked_tests?.map((t: any) => `${t.test_code} (${t.status})`).join(", ") || "None"}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODULE 03: Interactive Architecture Studio
// ==========================================
export function ArchitectureStudioView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [diagrams, setDiagrams] = useState<any[]>([]);
  const [drift, setDrift] = useState<any | null>(null);
  const [mode, setMode] = useState<"designed" | "observed">("designed");
  const [selectedNode, setSelectedNode] = useState<any | null>(null);

  useEffect(() => {
    Promise.all([apiFetch<any[]>("/architecture"), apiFetch<any>("/architecture/drift")]).then(([d, dr]) => {
      setDiagrams(d);
      setDrift(dr);
    });
  }, []);

  const activeDiagram = diagrams.find((d) => d.mode === mode) || diagrams[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">System Design & Architecture Studio</h2>
          <p className="text-xs text-slate-400">Compare Designed HLD/C4 topology against Observed Runtime architecture to detect drift</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setMode("designed")}
            className={`px-3 py-1 rounded text-xs font-medium ${mode === "designed" ? "bg-indigo-600 text-white" : "text-slate-400"}`}
          >
            Designed Architecture
          </button>
          <button
            onClick={() => setMode("observed")}
            className={`px-3 py-1 rounded text-xs font-medium ${mode === "observed" ? "bg-indigo-600 text-white" : "text-slate-400"}`}
          >
            Observed Runtime (OTel)
          </button>
        </div>
      </div>

      {drift?.drift_detected && (
        <div className="bg-amber-950/40 border border-amber-700/70 rounded-xl p-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Architecture Drift Detected:</strong> {drift.undocumented_nodes.length} undocumented service(s) and{" "}
              {drift.undocumented_edges.length} undocumented call(s) observed in production runtime.
            </span>
          </div>
          <button onClick={() => setMode("observed")} className="px-2.5 py-1 rounded bg-amber-600 text-slate-950 font-semibold">
            Inspect Drift
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-3 overflow-x-auto">
          {activeDiagram ? (
            <svg viewBox="0 0 1000 420" className="w-full h-[380px] bg-slate-950 rounded-lg border border-slate-800/80">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                </marker>
              </defs>
              {activeDiagram.edges.map((edge: any) => {
                const src = activeDiagram.nodes.find((n: any) => n.id === edge.source);
                const tgt = activeDiagram.nodes.find((n: any) => n.id === edge.target);
                if (!src || !tgt) return null;
                const isDrift = edge.label?.includes("UNDOCUMENTED");
                return (
                  <g key={edge.id}>
                    <line
                      x1={src.x + 85}
                      y1={src.y + 28}
                      x2={tgt.x}
                      y2={tgt.y + 28}
                      stroke={isDrift ? "#f59e0b" : "#4f46e5"}
                      strokeWidth={isDrift ? 2.5 : 1.8}
                      strokeDasharray={isDrift ? "6 4" : undefined}
                      markerEnd="url(#arrow)"
                    />
                    <text
                      x={(src.x + 85 + tgt.x) / 2}
                      y={(src.y + tgt.y) / 2 + 20}
                      fill={isDrift ? "#fbbf24" : "#94a3b8"}
                      fontSize="10"
                      textAnchor="middle"
                    >
                      {edge.label}
                    </text>
                  </g>
                );
              })}

              {activeDiagram.nodes.map((node: any) => {
                const isDrift = node.team?.includes("DRIFT");
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNode(node)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width="170"
                      height="56"
                      rx="8"
                      fill={isDrift ? "#451a03" : "#0f172a"}
                      stroke={selectedNode?.id === node.id ? "#818cf8" : isDrift ? "#f59e0b" : "#334155"}
                      strokeWidth={selectedNode?.id === node.id ? 2.5 : 1.5}
                    />
                    <text x={node.x + 12} y={node.y + 22} fill="#f8fafc" fontSize="11" fontWeight="600">
                      {node.label}
                    </text>
                    <text x={node.x + 12} y={node.y + 40} fill={isDrift ? "#fbbf24" : "#94a3b8"} fontSize="9.5">
                      {node.type} · ${node.cost}/mo
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">Loading architecture topology...</div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Component Inspector
          </div>
          {selectedNode ? (
            <div className="space-y-2 text-xs">
              <div className="text-sm font-semibold text-slate-100">{selectedNode.label}</div>
              <div className="text-slate-400">Type: <span className="text-slate-200">{selectedNode.type}</span></div>
              <div className="text-slate-400">Owner Team: <span className="text-slate-200">{selectedNode.team}</span></div>
              <div className="text-slate-400">Monthly Cost: <span className="text-emerald-300">${selectedNode.cost}</span></div>
              {selectedNode.entity_id && (
                <button
                  onClick={() => onInspectEntity(selectedNode.entity_id, selectedNode.label)}
                  className="w-full mt-2 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium"
                >
                  Open Knowledge Graph Entity
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500">Click any component on the architecture canvas to inspect ownership, cost, and dependencies.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODULE 09: Database Intelligence & Reverse Dependency Explorer
// ==========================================
export function DatabaseIntelligenceView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [dbs, setDbs] = useState<any[]>([]);
  const [revDep, setRevDep] = useState<any | null>(null);

  useEffect(() => {
    apiFetch<any[]>("/databases").then(setDbs);
  }, []);

  async function exploreColumn(dbId: string, colName: string) {
    const res = await apiFetch<any>(`/databases/${dbId}/reverse-dependencies?column=${encodeURIComponent(colName)}`);
    setRevDep(res);
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Database Intelligence & Reverse Dependency Explorer</h2>
        <p className="text-xs text-slate-400">Read-only metadata discovery, query latency P50/P95/P99, and column-level downstream impact</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {dbs.map((db) => (
          <div key={db.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-indigo-400" />
                <div>
                  <div className="text-sm font-semibold">{db.schema_name}.{db.table_name}</div>
                  <div className="text-[11px] text-slate-400">{db.engine} · {db.host}</div>
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 uppercase">
                {db.classification}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center bg-slate-950 p-2 rounded-lg border border-slate-800">
              <div><div className="text-[10px] text-slate-500">P50</div><div className="text-xs font-semibold">{db.p50_query_ms}ms</div></div>
              <div><div className="text-[10px] text-slate-500">P95</div><div className="text-xs font-semibold">{db.p95_query_ms}ms</div></div>
              <div><div className="text-[10px] text-slate-500">P99</div><div className="text-xs font-semibold text-amber-300">{db.p99_query_ms}ms</div></div>
              <div><div className="text-[10px] text-slate-500">Pool</div><div className="text-xs font-semibold">{db.connection_pool_pct}%</div></div>
            </div>

            <div>
              <div className="text-[11px] text-slate-400 mb-1.5">Click a column to run Reverse Dependency Explorer:</div>
              <div className="flex flex-wrap gap-1.5">
                {(db.columns || []).map((c: any) => (
                  <button
                    key={c.name}
                    onClick={() => exploreColumn(db.id, c.name)}
                    className="px-2 py-1 rounded bg-slate-950 hover:bg-indigo-950 border border-slate-700 hover:border-indigo-500 text-[11px] font-mono"
                  >
                    {c.name} <span className="text-slate-500">({c.type})</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {revDep && (
        <div className="bg-slate-900 border border-indigo-700/70 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-indigo-300">
              Reverse Dependencies for `{revDep.database}.{revDep.selected_column}`
            </div>
            <span className="text-xs text-slate-400">
              {revDep.graph_impact?.total_impacted ?? 0} connected entities
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {Object.entries(revDep.graph_impact?.impacted_by_type || {}).map(([type, items]: [string, any]) => (
              <div key={type} className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="font-semibold text-slate-300 mb-1">{type}</div>
                {items.map((it: any) => (
                  <button
                    key={it.id}
                    onClick={() => onInspectEntity(it.entity_id, it.name)}
                    className="block text-left text-indigo-300 hover:underline py-0.5"
                  >
                    • {it.name}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODULE 13: Distributed Tracing & Mergeable Percentiles
// ==========================================
export function ObservabilityView() {
  const [traces, setTraces] = useState<any[]>([]);
  const [pcts, setPcts] = useState<any | null>(null);
  const [windowLabel, setWindowLabel] = useState("1h");

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>("/traces"),
      apiFetch<any>(`/telemetry/percentiles?window=${windowLabel}`),
    ]).then(([t, p]) => {
      setTraces(t);
      setPcts(p);
    });
  }, [windowLabel]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Distributed Tracing & Mergeable Latency Percentiles</h2>
          <p className="text-xs text-slate-400">OpenTelemetry waterfall traces & HDR-bucketed percentiles (never averaged across instances)</p>
        </div>
        <select
          value={windowLabel}
          onChange={(e) => setWindowLabel(e.target.value)}
          className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-xs"
        >
          <option value="5m">Last 5 minutes</option>
          <option value="15m">Last 15 minutes</option>
          <option value="1h">Last 1 hour</option>
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
        </select>
      </div>

      {pcts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            ["Samples", pcts.sample_count?.toLocaleString()],
            ["P50", `${pcts.p50_ms} ms`],
            ["P75", `${pcts.p75_ms} ms`],
            ["P90", `${pcts.p90_ms} ms`],
            ["P95", `${pcts.p95_ms} ms`],
            ["P99", `${pcts.p99_ms} ms`],
            ["P99.9", `${pcts.p99_9_ms} ms`],
          ].map(([k, v]) => (
            <div key={String(k)} className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">{k}</div>
              <div className="text-sm font-bold text-slate-100 mt-0.5">{v}</div>
            </div>
          ))}
        </div>
      )}

      {traces.map((tr) => {
        const maxDur = Math.max(...tr.spans.map((s: any) => s.start_offset_ms + s.duration_ms), 1);
        return (
          <div key={tr.trace_id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-indigo-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> Trace {tr.trace_id}
              </span>
              <span className="text-slate-400">{tr.spans.length} spans · total {maxDur}ms</span>
            </div>
            <div className="space-y-1.5">
              {tr.spans.map((sp: any) => {
                const leftPct = (sp.start_offset_ms / maxDur) * 100;
                const widthPct = Math.max((sp.duration_ms / maxDur) * 100, 2);
                return (
                  <div key={sp.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <div className="col-span-4 truncate">
                      <span className="text-slate-300 font-medium">{sp.service_name}</span>
                      <span className="text-slate-500 ml-1.5">{sp.operation_name}</span>
                    </div>
                    <div className="col-span-7 bg-slate-950 h-5 rounded relative overflow-hidden border border-slate-800/80">
                      <div
                        className="absolute top-0.5 bottom-0.5 rounded bg-indigo-500/80"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="col-span-1 text-right font-mono text-[11px] text-slate-300">{sp.duration_ms}ms</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
