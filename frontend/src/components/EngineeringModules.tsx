"use client";

import React, { useEffect, useState } from "react";
import { GitBranch, Globe, Play, CheckCircle2, XCircle, Server, Shield, Code2, ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api";

// MODULE 05: Services Catalog
export function ServicesView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [services, setServices] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>("/services").then(setServices);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Server className="w-5 h-5 text-indigo-400" /> Internal Service Catalog</h2>
        <p className="text-xs text-slate-400">Service ownership, SLO compliance, error budgets, security classification, and monthly cost</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {services.map((s) => (
          <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-100">{s.name}</div>
                <div className="text-slate-400">{s.team_name} · {s.runtime}</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${s.status === "healthy" ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                {s.status}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
              <div><div className="text-[10px] text-slate-500">SLO</div><div className="font-semibold text-emerald-300">{s.slo_current_pct}%</div></div>
              <div><div className="text-[10px] text-slate-500">Err Budget</div><div className="font-semibold">{s.error_budget_remaining_pct}%</div></div>
              <div><div className="text-[10px] text-slate-500">Cost/mo</div><div className="font-semibold">${s.monthly_cost_usd.toLocaleString()}</div></div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] uppercase">{s.tier} · {s.security_classification}</span>
              <button onClick={() => onInspectEntity(s.id, s.name)} className="text-indigo-300 hover:underline font-medium">
                Inspect Graph →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// MODULE 08: API Management & OpenAPI Explorer
export function ApisView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [apis, setApis] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);

  useEffect(() => {
    apiFetch<any[]>("/apis").then((res) => {
      setApis(res);
      if (res.length > 0) setSelected(res[0]);
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Globe className="w-5 h-5 text-indigo-400" /> API Management & Contract Explorer</h2>
        <p className="text-xs text-slate-400">REST, gRPC, GraphQL, WebSocket, and MCP endpoint catalog with P50/P95/P99 latency and cost per request</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
          {apis.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelected(a)}
              className={`w-full text-left p-3 rounded-lg border text-xs ${selected?.id === a.id ? "bg-indigo-950/60 border-indigo-600" : "bg-slate-950 border-slate-800"}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-indigo-300">{a.protocol} · {a.method}</span>
                <span className="text-[10px] text-slate-400">{a.rps} req/s</span>
              </div>
              <div className="font-mono text-slate-200 mt-1 truncate">{a.path}</div>
              <div className="text-[11px] text-slate-400 mt-1">P95: {a.p95_ms}ms · P99: {a.p99_ms}ms · Err: {a.error_rate_pct}%</div>
            </button>
          ))}
        </div>
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          {selected && (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-mono font-semibold text-indigo-300">{selected.method} {selected.path}</div>
                  <div className="text-slate-400 mt-0.5">{selected.business_purpose}</div>
                </div>
                <button onClick={() => onInspectEntity(selected.id, selected.path)} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300">
                  Graph Dependencies
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 bg-slate-950 p-3 rounded-lg border border-slate-800 text-center">
                <div><div className="text-[10px] text-slate-500">P50</div><div className="font-semibold">{selected.p50_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">P95</div><div className="font-semibold">{selected.p95_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">P99</div><div className="font-semibold text-amber-300">{selected.p99_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">Availability</div><div className="font-semibold text-emerald-300">{selected.availability_pct}%</div></div>
                <div><div className="text-[10px] text-slate-500">Cost/Req</div><div className="font-semibold">${selected.cost_per_req_usd}</div></div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="font-semibold text-slate-300">Contract & Security Metadata</div>
                <div className="text-slate-400">Service: <span className="text-slate-200">{selected.service_name}</span> · Version: <span className="text-slate-200">{selected.version}</span></div>
                <div className="text-slate-400">Authentication: <span className="text-emerald-300">{selected.auth_method}</span></div>
                <div className="text-slate-400">Data Origin: <span className="font-mono text-amber-300">{selected.data_origin}</span></div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// MODULE 11: Development & Source Code Knowledge Graph
export function DevelopmentView({ onInspectEntity }: { onInspectEntity: (id: string, label: string) => void }) {
  const [repos, setRepos] = useState<any[]>([]);
  const [graph, setGraph] = useState<any | null>(null);

  useEffect(() => {
    Promise.all([apiFetch<any[]>("/repositories"), apiFetch<any>("/source-graph")]).then(([r, g]) => {
      setRepos(r);
      setGraph(g);
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Code2 className="w-5 h-5 text-indigo-400" /> Source Code & Development Intelligence</h2>
        <p className="text-xs text-slate-400">Repositories, coverage, technical debt, and end-to-end Source Code Knowledge Graph</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {repos.map((r) => (
          <div key={r.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-sm flex items-center gap-1.5"><GitBranch className="w-4 h-4 text-indigo-400" /> {r.full_name}</div>
              <span className="px-2 py-0.5 rounded bg-slate-800">{r.provider} · {r.default_branch}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
              <div><div className="text-[10px] text-slate-500">Coverage</div><div className="font-semibold text-emerald-300">{r.test_coverage_pct}%</div></div>
              <div><div className="text-[10px] text-slate-500">Tech Debt</div><div className="font-semibold text-amber-300">{r.tech_debt_hours}h</div></div>
              <div><div className="text-[10px] text-slate-500">Open PRs</div><div className="font-semibold">{r.open_prs}</div></div>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-slate-400">Recent Commits</div>
              {(r.recent_commits || []).map((c: any) => (
                <div key={c.sha} className="bg-slate-950 px-2.5 py-1.5 rounded border border-slate-800 flex justify-between">
                  <span className="truncate max-w-xs"><code className="text-indigo-300 mr-1.5">{c.sha}</code>{c.message}</span>
                  <span className="text-slate-500">{c.author}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {graph?.chains && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Source Code Knowledge Graph Traceability</div>
          {graph.chains.map((ch: any, idx: number) => (
            <div key={idx} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-wrap items-center gap-2">
              <span className="px-2 py-1 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">{ch.requirement}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="px-2 py-1 rounded bg-slate-800">{ch.business_rule}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="px-2 py-1 rounded bg-slate-800">{ch.repository}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="px-2 py-1 rounded bg-slate-800 font-mono">{ch.api}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">{ch.latest_deploy}</span>
              <span className="ml-auto text-[11px] text-slate-400">Confidence: {(ch.confidence * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// MODULE 15: Testing & Requirements Traceability Matrix (RTM)
export function TestingRtmView() {
  const [tests, setTests] = useState<any[]>([]);
  const load = () => apiFetch<any[]>("/tests").then(setTests);
  useEffect(() => {
    load();
  }, []);

  async function runTest(id: string) {
    await apiFetch(`/tests/${id}/run`, { method: "POST" });
    load();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Shield className="w-5 h-5 text-emerald-400" /> Testing & Requirements Traceability Matrix (RTM)</h2>
        <p className="text-xs text-slate-400">Every requirement linked to automated tests, coverage, AI evaluations, and execution status</p>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">Test Code</th>
              <th className="p-3">Requirement</th>
              <th className="p-3">Title</th>
              <th className="p-3">Type</th>
              <th className="p-3">Coverage</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {tests.map((t) => (
              <tr key={t.id} className="hover:bg-slate-950/60">
                <td className="p-3 font-mono text-indigo-300">{t.test_code}</td>
                <td className="p-3 font-mono text-amber-300">{t.requirement_code}</td>
                <td className="p-3 font-medium">{t.title}</td>
                <td className="p-3 uppercase text-[10px]">{t.test_type}</td>
                <td className="p-3">{t.coverage_pct}%</td>
                <td className="p-3">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    {t.status === "passed" ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-rose-400" />}
                    {t.status}
                  </span>
                </td>
                <td className="p-3">
                  <button onClick={() => runTest(t.id)} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[11px] inline-flex items-center gap-1">
                    <Play className="w-3 h-3" /> Run
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
