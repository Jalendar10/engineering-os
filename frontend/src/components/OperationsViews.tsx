"use client";

import React, { useEffect, useState } from "react";
import { Play, Plus, RefreshCw, ShieldCheck, AlertOctagon, Cpu, DollarSign, Users, GitBranch } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function CommandCenterView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [data, setData] = useState<any | null>(null);
  useEffect(() => {
    apiFetch<any>("/command-center").then(setData);
  }, []);

  if (!data) return <div className="text-xs text-slate-400">Loading Command Center...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Executive Command Center</h2>
          <p className="text-xs text-slate-400">
            Unified organization health, delivery, AI operations, and FinOps · Origin:{" "}
            <span className="text-amber-300 font-mono">{data.data_origin}</span>
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          Org Health Score: <span className="font-bold text-emerald-400">{data.organization_health.score}%</span> · SLO{" "}
          <span className="font-semibold text-indigo-300">{data.organization_health.slo_compliance_pct}%</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          ["Active Projects", data.kpis.active_projects],
          ["Completion", `${data.kpis.work_completion_pct}%`],
          ["Active Services", data.kpis.active_services],
          ["Business Rules", data.kpis.active_business_rules],
          ["Active AI Agents", data.kpis.active_ai_agents],
          ["Open Incidents", data.kpis.open_incidents],
          ["Deploys (7d)", data.kpis.deployment_frequency_week],
          ["Failed Deploys", data.kpis.failed_deployments],
          ["Cloud Spend", `$${data.kpis.cloud_expenditure_usd.toLocaleString()}`],
          ["AI Spend", `$${data.kpis.ai_expenditure_usd.toLocaleString()}`],
          ["AI Eval Avg", data.ai_summary.avg_eval_score],
          ["Pending Controls", data.kpis.pending_governance_controls],
        ].map(([label, val]) => (
          <div key={String(label)} className="bg-slate-900 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">{label}</div>
            <div className="text-lg font-bold text-slate-100 mt-0.5">{val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Service Health & Error Budgets</div>
          {data.services.map((s: any) => (
            <button
              key={s.id}
              onClick={() => onInspectEntity(s.id, s.name)}
              className="w-full text-left bg-slate-950 border border-slate-800 hover:border-indigo-600 rounded-lg p-3 flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-semibold text-slate-100">{s.name}</div>
                <div className="text-slate-400">{s.tier} · SLO {s.slo_current_pct}%</div>
              </div>
              <div className="text-right">
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${s.status === "healthy" ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                  {s.status}
                </span>
                <div className="text-[11px] text-slate-400 mt-1">Budget: {s.error_budget_remaining_pct}%</div>
              </div>
            </button>
          ))}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Slowest APIs & Active Incidents</div>
          {data.top_slow_apis.map((a: any) => (
            <div key={a.id} className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between text-xs">
              <span className="font-mono text-indigo-300">{a.method} {a.path}</span>
              <span className="text-amber-300 font-semibold">P99: {a.p99_ms}ms</span>
            </div>
          ))}
          {data.recent_incidents.map((i: any) => (
            <button
              key={i.id}
              onClick={() => onInspectEntity(i.id, i.code)}
              className="w-full text-left bg-rose-950/30 border border-rose-800/70 rounded-lg p-2.5 text-xs"
            >
              <div className="font-semibold text-rose-300">{i.code} ({i.severity}) · {i.title}</div>
              <div className="text-slate-400 mt-0.5">{i.sli_impact}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProjectsView() {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [assigneeType, setAssigneeType] = useState("hybrid");

  const load = () => apiFetch<any[]>("/work-items").then(setItems);
  useEffect(() => {
    load();
  }, []);

  async function addWorkItem() {
    if (!title.trim()) return;
    await apiFetch("/work-items", {
      method: "POST",
      body: JSON.stringify({
        item_code: `TSK-${Math.floor(100 + Math.random() * 900)}`,
        title,
        level: "task",
        assignee_type: assigneeType,
        status: "todo",
      }),
    });
    setTitle("");
    load();
  }

  async function cycleStatus(item: any) {
    const next = item.status === "todo" ? "in_progress" : item.status === "in_progress" ? "done" : "todo";
    await apiFetch(`/work-items/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: next }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Projects & 10-Level Work Hierarchy</h2>
          <p className="text-xs text-slate-400">Portfolio → Project → Story → Task assigned to Humans, AI Agents, or Hybrid teams</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New task title..."
            className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-xs"
          />
          <select
            value={assigneeType}
            onChange={(e) => setAssigneeType(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs"
          >
            <option value="human">Human</option>
            <option value="agent">AI Agent</option>
            <option value="hybrid">Hybrid</option>
          </select>
          <button onClick={addWorkItem} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium inline-flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Level</th>
              <th className="p-3">Title</th>
              <th className="p-3">Assignee</th>
              <th className="p-3">Status (click)</th>
              <th className="p-3">Priority</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {items.map((w) => (
              <tr key={w.id} className="hover:bg-slate-950/60">
                <td className="p-3 font-mono text-indigo-300">{w.item_code}</td>
                <td className="p-3 uppercase text-[10px] text-slate-400">{w.level}</td>
                <td className="p-3 font-medium">{w.title}</td>
                <td className="p-3"><span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] uppercase">{w.assignee_type}</span></td>
                <td className="p-3">
                  <button onClick={() => cycleStatus(w)} className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 text-[11px]">
                    {w.status}
                  </button>
                </td>
                <td className="p-3 uppercase text-[10px]">{w.priority}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AgentsAndObservabilityView({ mode }: { mode: "agents" | "ai-observability" }) {
  const [agents, setAgents] = useState<any[]>([]);
  const [execs, setExecs] = useState<any[]>([]);
  const [selectedExec, setSelectedExec] = useState<any | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [agName, setAgName] = useState("");
  const [agRole, setAgRole] = useState("Software Development Agent");

  const AGENT_ROLES = [
    "Product Manager Agent",
    "Business Analyst Agent",
    "Solution Architect Agent",
    "System Design Agent",
    "Software Development Agent",
    "Frontend Agent",
    "Backend Agent",
    "Data Engineering Agent",
    "Database Agent",
    "AI/ML Engineering Agent",
    "Testing Agent",
    "Code Review Agent",
    "Documentation Agent",
    "Security Review Agent",
    "DevOps Agent",
    "SRE Agent",
    "Incident Analysis Agent",
    "Cost Optimization Agent",
  ];

  const load = () => {
    apiFetch<any[]>("/agents").then(setAgents);
    apiFetch<any[]>("/ai-executions").then((e) => {
      setExecs(e);
      if (e.length > 0 && !selectedExec) setSelectedExec(e[0]);
    });
  };

  useEffect(() => {
    load();
  }, []);

  async function createAgent() {
    if (!agName.trim()) return;
    await apiFetch("/agents", {
      method: "POST",
      body: JSON.stringify({
        agent_code: `AGT-${Math.floor(100 + Math.random() * 900)}`,
        name: agName,
        role: agRole,
        description: `Least-privilege ${agRole}`,
      }),
    });
    setAgName("");
    setShowCreate(false);
    load();
  }

  async function runAgent(agentId: string) {
    await apiFetch(`/agents/${agentId}/execute`, {
      method: "POST",
      body: JSON.stringify({ task_prompt: "Evaluate architecture & rule compliance", require_approval: true }),
    });
    load();
  }

  async function decideHitl(execId: string, decision: "approved" | "rejected") {
    await apiFetch(`/ai-executions/${execId}/decision?decision=${decision}`, { method: "POST" });
    load();
  }

  if (mode === "agents") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">AI Agent Factory & Governance</h2>
            <p className="text-xs text-slate-400">18+ specialized roles, least-privilege permissions, MCP servers, budgets, and HITL gates</p>
          </div>
          <button onClick={() => setShowCreate((v) => !v)} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium inline-flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> New AI Agent
          </button>
        </div>

        {showCreate && (
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input value={agName} onChange={(e) => setAgName(e.target.value)} placeholder="Agent Name" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <select value={agRole} onChange={(e) => setAgRole(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5">
              {AGENT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <button onClick={createAgent} className="px-3 py-1.5 rounded bg-indigo-600 font-medium">Register Agent</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {agents.map((a) => (
            <div key={a.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-indigo-300">{a.agent_code}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">{a.prompt_version}</span>
              </div>
              <div className="text-sm font-semibold flex items-center gap-1.5"><Cpu className="w-4 h-4 text-indigo-400" /> {a.name}</div>
              <div className="text-[11px] text-indigo-300">{a.role}</div>
              <div className="text-xs text-slate-400">{a.description}</div>
              <div className="text-[11px] text-slate-300">Model: {a.model_provider} / {a.model_name}</div>
              <div className="text-[11px] text-slate-400">Eval: {a.eval_score} · Budget: ${a.monthly_budget_usd}/mo · HITL: {a.requires_hitl ? "Required" : "Auto"}</div>
              <button
                onClick={() => runAgent(a.id)}
                className="w-full mt-2 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" /> Execute Supervised Run
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">AI & LLM Observability</h2>
        <p className="text-xs text-slate-400">Token accounting, TTFT, TPS, guardrails, HITL approval gates, and execution trace steps</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
          {execs.map((e) => (
            <button
              key={e.id}
              onClick={() => setSelectedExec(e)}
              className={`w-full text-left p-3 rounded-lg border text-xs ${selectedExec?.id === e.id ? "bg-indigo-950/60 border-indigo-600" : "bg-slate-950 border-slate-800"}`}
            >
              <div className="flex justify-between font-semibold">
                <span>{e.agent_name}</span>
                <span className="text-emerald-300">${e.total_cost_usd.toFixed(4)}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{e.model_name} · {e.input_tokens + e.output_tokens} tokens · {e.status}</div>
            </button>
          ))}
        </div>
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          {selectedExec && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-indigo-300">Trace {selectedExec.trace_id}</span>
                <div className="flex items-center gap-2">
                  {selectedExec.human_approval_status === "pending" && (
                    <>
                      <button onClick={() => decideHitl(selectedExec.id, "approved")} className="px-2.5 py-1 rounded bg-emerald-600 text-slate-950 font-semibold">
                        Approve HITL
                      </button>
                      <button onClick={() => decideHitl(selectedExec.id, "rejected")} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">
                        Reject
                      </button>
                    </>
                  )}
                  <span className="px-2 py-0.5 rounded bg-slate-800">{selectedExec.metric_origin}</span>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-xs">
                <div><div className="text-[10px] text-slate-500">TTFT</div><div className="font-semibold">{selectedExec.ttft_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">Total</div><div className="font-semibold">{selectedExec.total_latency_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">Speed</div><div className="font-semibold">{selectedExec.tokens_per_sec} tok/s</div></div>
                <div><div className="text-[10px] text-slate-500">Eval</div><div className="font-semibold text-emerald-300">{selectedExec.eval_score}</div></div>
              </div>
              <div className="text-xs text-slate-300 bg-slate-950 p-3 rounded border border-slate-800">{selectedExec.decision_summary}</div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
                  <span>LangSmith-Style Request Data Flow (ms)</span>
                  <span>Total: {selectedExec.total_latency_ms}ms</span>
                </div>
                {(() => {
                  const steps = selectedExec.steps || [];
                  const totalMs = Math.max(steps.reduce((acc: number, s: any) => acc + Number(s.duration_ms || 0), 0), 1);
                  let offset = 0;
                  return steps.map((st: any, idx: number) => {
                    const dur = Number(st.duration_ms || 0);
                    const startMs = offset;
                    offset += dur;
                    const leftPct = (startMs / totalMs) * 100;
                    const widthPct = Math.max((dur / totalMs) * 100, 3);
                    return (
                      <div key={idx} className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-indigo-300 mr-2">{idx + 1}. {st.step}</span>
                            <span className="text-slate-300">{st.detail}</span>
                          </div>
                          <span className="font-mono text-emerald-300">+{startMs.toFixed(0)}ms · {dur}ms</span>
                        </div>
                        <div className="h-2 bg-slate-900 rounded overflow-hidden relative">
                          <div className="absolute top-0 bottom-0 bg-indigo-500 rounded" style={{ left: `${leftPct}%`, width: `${widthPct}%` }} />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function GenericModuleView({
  moduleId,
  onInspectEntity,
  theme,
  onToggleTheme,
}: {
  moduleId: string;
  onInspectEntity: (id: string, label: string) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}) {
  const [payload, setPayload] = useState<any>(null);

  useEffect(() => {
    const endpointMap: Record<string, string> = {
      services: "/services",
      apis: "/apis",
      development: "/repositories",
      lineage: "/lineage",
      infrastructure: "/infrastructure",
      testing: "/tests",
      deployments: "/deployments",
      incidents: "/incidents",
      people: "/people",
      governance: "/governance",
      finops: "/finops",
      knowledge: "/documents",
      integrations: "/integrations",
    };
    const ep = endpointMap[moduleId];
    if (ep) {
      apiFetch(ep).then(setPayload).catch(() => setPayload(null));
    }
  }, [moduleId]);

  if (moduleId === "settings") {
    return (
      <div className="space-y-4 max-w-2xl">
        <h2 className="text-lg font-semibold">Platform Settings</h2>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-sm">Interface Theme</div>
              <div className="text-slate-400">Switch between high-contrast dark and light modes</div>
            </div>
            <button onClick={onToggleTheme} className="px-3 py-1.5 rounded bg-indigo-600 text-white font-medium">
              Current: {theme} (Toggle)
            </button>
          </div>
          <div className="pt-3 border-t border-slate-800 text-slate-400">
            Data Origin Policy: All demonstration entities are explicitly labeled <code>demonstration</code>; measured OpenTelemetry spans and user-created records are labeled <code>measured</code>.
          </div>
        </div>
      </div>
    );
  }

  if (!payload) return <div className="text-xs text-slate-400">Loading {moduleId}...</div>;

  if (moduleId === "finops") {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><DollarSign className="w-5 h-5 text-emerald-400" /> Financial Intelligence & FinOps</h2>
        <div className="grid grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Total Monthly</div><div className="text-lg font-bold">${payload.summary.total_usd.toLocaleString()}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Directly Measured</div><div className="text-lg font-bold text-emerald-300">${payload.summary.measured_usd.toLocaleString()}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Allocated</div><div className="text-lg font-bold text-amber-300">${payload.summary.allocated_usd.toLocaleString()}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Estimated</div><div className="text-lg font-bold text-slate-300">${payload.summary.estimated_usd.toLocaleString()}</div></div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {payload.records.map((r: any) => (
            <div key={r.id} className="p-3 flex items-center justify-between text-xs">
              <div><span className="font-semibold">{r.dimension_name}</span> <span className="text-slate-400">({r.category})</span></div>
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px]">{r.cost_basis}</span>
                <span className="font-mono font-semibold">${r.amount_usd.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (moduleId === "deployments") {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><GitBranch className="w-5 h-5 text-indigo-400" /> CI/CD & DORA Metrics</h2>
        <div className="grid grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Deploys (7d)</div><div className="text-lg font-bold">{payload.dora.deployment_frequency_7d}</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Lead Time</div><div className="text-lg font-bold">{payload.dora.change_lead_time_hrs}h</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">Change Failure Rate</div><div className="text-lg font-bold">{payload.dora.change_failure_rate_pct}%</div></div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3"><div className="text-[11px] text-slate-400">MTTR</div><div className="text-lg font-bold">{payload.dora.mttr_minutes}m</div></div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {payload.deployments.map((d: any) => (
            <div key={d.id} className="p-3 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-indigo-300">{d.service_name}</span> {d.version} ({d.strategy})
                <div className="text-slate-400">P95: {d.p95_before_ms}ms → {d.p95_after_ms}ms · Error: {d.error_rate_before}% → {d.error_rate_after}%</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">{d.status}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (moduleId === "people") {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Users className="w-5 h-5 text-indigo-400" /> People, Teams & Capacity</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {payload.teams.map((t: any) => (
            <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs">
              <div className="font-semibold text-sm">{t.name}</div>
              <div className="text-slate-400 mt-1">On-call: {t.oncall_schedule} · Capacity: {t.capacity_points} pts</div>
            </div>
          ))}
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {payload.people.map((p: any) => (
            <div key={p.id} className="p-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold">{p.full_name} <span className="text-slate-400">({p.role_title})</span></div>
                <div className="text-slate-400 mt-0.5">Skills: {(p.skills || []).join(", ")}</div>
              </div>
              <div className="text-right">
                <div className="text-indigo-300 font-semibold">{p.system_role}</div>
                <div className="text-slate-400">Workload: {p.workload_pct}%</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const rows = Array.isArray(payload) ? payload : [];
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold capitalize">{moduleId.replace("-", " ")}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rows.map((item: any, idx: number) => (
          <div key={item.id || idx} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1.5 text-xs">
            <div className="flex items-center justify-between font-semibold">
              <span className="text-slate-100">
                {item.name || item.title || item.full_name || item.path || item.provider || item.incident_code || item.test_code || item.control_code}
              </span>
              {item.id && (
                <button
                  onClick={() => onInspectEntity(item.id, item.name || item.title || item.incident_code || "Entity")}
                  className="text-[11px] text-indigo-300 hover:underline"
                >
                  Graph
                </button>
              )}
            </div>
            <pre className="text-[11px] text-slate-400 whitespace-pre-wrap font-mono overflow-x-auto max-h-40">
              {JSON.stringify(item, null, 2)}
            </pre>
            {moduleId === "integrations" && (
              <button
                onClick={async () => {
                  await apiFetch(`/integrations/${item.id}/discover`, { method: "POST" });
                  apiFetch("/integrations").then(setPayload);
                }}
                className="mt-2 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[11px] font-medium inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Run Read-Only Discovery
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
