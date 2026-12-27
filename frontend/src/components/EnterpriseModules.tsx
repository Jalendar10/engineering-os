"use client";

import React, { useEffect, useState } from "react";
import {
  Database,
  ArrowRight,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  FileText,
  RefreshCw,
  Rocket,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// MODULE 10: Data Flow & Column-Level Lineage
export function DataLineageView() {
  const [pipelines, setPipelines] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>("/lineage").then(setPipelines);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Database className="w-5 h-5 text-indigo-400" /> Data Flow & Column-Level Lineage</h2>
        <p className="text-xs text-slate-400">End-to-end ETL/ELT, Kafka/Flink, dbt, and RAG vector embedding pipelines with freshness & quality scores</p>
      </div>
      {pipelines.map((p) => (
        <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-100">{p.name}</div>
              <div className="text-slate-400">Orchestrator: {p.orchestrator}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-800">Freshness: {p.freshness_minutes}m</span>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">Quality: {p.quality_score}%</span>
              <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300">{p.completeness_pct}% complete</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-950 p-3 rounded-lg border border-slate-800">
            <div className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono">
              {(p.sources || []).join(", ")}
            </div>
            <ArrowRight className="w-4 h-4 text-indigo-400" />
            <div className="px-2.5 py-1.5 rounded bg-indigo-950/60 border border-indigo-700 text-indigo-200 font-medium">
              {p.orchestrator}
            </div>
            <ArrowRight className="w-4 h-4 text-indigo-400" />
            <div className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 font-mono">
              {(p.targets || []).join(", ")}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Column-Level Transformations</div>
            {(p.column_lineage || []).map((cl: any, i: number) => (
              <div key={i} className="bg-slate-950 px-3 py-1.5 rounded border border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-amber-300">{cl.source}</span>
                <span className="text-slate-400">[{cl.transform}]</span>
                <span className="text-emerald-300">{cl.target}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// MODULE 12: Infrastructure & Cloud Management
export function InfrastructureView() {
  const [infra, setInfra] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<any[]>("/infrastructure").then(setInfra);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Cpu className="w-5 h-5 text-indigo-400" /> Infrastructure & Cloud Topology</h2>
        <p className="text-xs text-slate-400">AWS, GCP, Kubernetes clusters, and GPU node pools with live utilization and cost attribution</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {infra.map((item) => (
          <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{item.name}</div>
                <div className="text-slate-400">{item.provider} · {item.resource_type} · {item.region}</div>
              </div>
              <span className="font-mono font-semibold text-emerald-300">${item.monthly_cost_usd.toLocaleString()}/mo</span>
            </div>
            {[
              ["CPU Utilization", item.cpu_pct, "bg-indigo-500"],
              ["RAM Utilization", item.ram_pct, "bg-cyan-500"],
              ["GPU Utilization", item.gpu_pct, "bg-amber-500"],
            ].map(([label, pct, color]) => (
              <div key={String(label)} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">{label}</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                  <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// MODULE 16: Incidents & Correlation Engine
export function IncidentsView() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [serviceId, setServiceId] = useState("");

  const load = () => {
    apiFetch<any[]>("/incidents").then(setIncidents);
    apiFetch<any[]>("/services").then((s) => {
      setServices(s);
      if (s.length > 0 && !serviceId) setServiceId(s[0].id);
    });
  };
  useEffect(() => {
    load();
  }, []);

  async function createIncident() {
    if (!title.trim() || !serviceId) return;
    await apiFetch("/incidents", {
      method: "POST",
      body: JSON.stringify({ service_id: serviceId, title, severity: "sev2" }),
    });
    setTitle("");
    load();
  }

  async function setStatus(id: string, status: string) {
    await apiFetch(`/incidents/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-rose-400" /> Incident & Reliability Management</h2>
          <p className="text-xs text-slate-400">Automated deployment & DB correlation (explicitly distinguished from confirmed root cause)</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs">
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New incident summary..." className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-xs" />
          <button onClick={createIncident} className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-xs font-medium inline-flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Declare
          </button>
        </div>
      </div>

      {incidents.map((inc) => (
        <div key={inc.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono font-semibold text-rose-300 mr-2">{inc.incident_code}</span>
              <span className="text-sm font-semibold">{inc.title}</span>
              <div className="text-slate-400 mt-0.5">Service: {inc.service_name} · SLI Impact: {inc.sli_impact}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 uppercase">{inc.severity}</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 uppercase">{inc.status}</span>
              {inc.status !== "resolved" && (
                <>
                  <button onClick={() => setStatus(inc.id, "mitigated")} className="px-2.5 py-1 rounded bg-amber-600 text-slate-950 font-semibold">Mitigate</button>
                  <button onClick={() => setStatus(inc.id, "resolved")} className="px-2.5 py-1 rounded bg-emerald-600 text-slate-950 font-semibold">Resolve</button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-amber-300">Probable Correlations (Not Confirmed Root Cause)</div>
              {(inc.probable_correlations || []).map((c: any, idx: number) => (
                <div key={idx} className="text-slate-300">
                  • <strong>{c.type}</strong> <code>{c.ref}</code> ({(c.confidence * 100).toFixed(0)}%): {c.note}
                </div>
              ))}
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Incident Timeline</div>
              {(inc.timeline || []).map((t: any, idx: number) => (
                <div key={idx} className="text-slate-300">
                  <span className="font-mono text-indigo-300 mr-2">{t.time}</span> {t.event}
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// MODULE 17: Governance, Compliance Evidence & Audit Logs
export function GovernanceView() {
  const [controls, setControls] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [tab, setTab] = useState<"controls" | "audit">("controls");

  const load = () => {
    apiFetch<any[]>("/governance").then(setControls);
    apiFetch<any[]>("/audit-logs").then(setLogs).catch(() => setLogs([]));
  };
  useEffect(() => {
    load();
  }, []);

  async function verifyControl(id: string, currentEvidence: number) {
    await apiFetch(`/governance/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({ review_status: "verified", evidence_count: currentEvidence + 1 }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-emerald-400" /> Security, Governance & Audit Logs</h2>
          <p className="text-xs text-slate-400">SOC 2, NIST AI RMF, PCI DSS evidence-backed controls (compliance requires verified evidence)</p>
        </div>
        <div className="flex gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
          <button onClick={() => setTab("controls")} className={`px-3 py-1 rounded ${tab === "controls" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Controls</button>
          <button onClick={() => setTab("audit")} className={`px-3 py-1 rounded ${tab === "audit" ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Audit Logs ({logs.length})</button>
        </div>
      </div>

      {tab === "controls" ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3">Framework</th>
                <th className="p-3">Code</th>
                <th className="p-3">Control</th>
                <th className="p-3">Evidence</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {controls.map((c) => (
                <tr key={c.id} className="hover:bg-slate-950/60">
                  <td className="p-3 font-semibold text-indigo-300">{c.framework}</td>
                  <td className="p-3 font-mono">{c.control_code}</td>
                  <td className="p-3">{c.title}</td>
                  <td className="p-3">{c.evidence_count} items</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${c.review_status === "verified" ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                      {c.review_status}
                    </span>
                  </td>
                  <td className="p-3">
                    <button onClick={() => verifyControl(c.id, c.evidence_count)} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[11px]">
                      Attach Evidence & Verify
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 text-xs">
          {logs.map((l) => (
            <div key={l.id} className="p-3 flex items-center justify-between">
              <div>
                <span className="font-mono text-indigo-300 mr-2">{l.action}</span>
                <span className="text-slate-300">{l.entity_type}</span>
                <span className="text-slate-500 ml-2">by {l.actor_email}</span>
              </div>
              <span className="text-slate-500">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// MODULE 19: Knowledge & Documentation Workspace
export function KnowledgeView() {
  const [docs, setDocs] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [docType, setDocType] = useState("adr");

  const load = () => apiFetch<any[]>("/documents").then(setDocs);
  useEffect(() => {
    load();
  }, []);

  async function createDoc() {
    if (!title.trim()) return;
    await apiFetch("/documents", {
      method: "POST",
      body: JSON.stringify({ doc_type: docType, title, content_md: content }),
    });
    setTitle("");
    setContent("");
    load();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><FileText className="w-5 h-5 text-indigo-400" /> Knowledge, ADRs & Runbooks</h2>
        <p className="text-xs text-slate-400">Versioned documentation linked to services & rules with staleness detection</p>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <select value={docType} onChange={(e) => setDocType(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
            <option value="adr">ADR</option>
            <option value="architecture">Architecture</option>
            <option value="runbook">Runbook</option>
            <option value="sop">SOP</option>
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Document title..." className="md:col-span-2 bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
          <button onClick={createDoc} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-medium">Publish Document</button>
        </div>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={2} placeholder="Markdown content..." className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2 font-mono" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {docs.map((d) => (
          <div key={d.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300">{d.doc_type} · v{d.version}</span>
              {d.is_stale && <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300">Stale — Needs Review</span>}
            </div>
            <div className="text-sm font-semibold">{d.title}</div>
            <pre className="text-slate-300 whitespace-pre-wrap font-sans bg-slate-950 p-2.5 rounded border border-slate-800">{d.content_md}</pre>
          </div>
        ))}
      </div>
    </div>
  );
}

// MODULE 20 & SECTION 8: Integrations + Autonomous Development Workflow
export function IntegrationsAndWorkflowView() {
  const [conns, setConns] = useState<any[]>([]);
  const [objective, setObjective] = useState("Add real-time velocity limit check to cross-border payments");
  const [wfResult, setWfResult] = useState<any | null>(null);

  const load = () => apiFetch<any[]>("/integrations").then(setConns);
  useEffect(() => {
    load();
  }, []);

  async function runWorkflow() {
    const res = await apiFetch<any>("/autonomous-workflow/run", {
      method: "POST",
      body: JSON.stringify({ objective, priority: "high" }),
    });
    setWfResult(res);
  }

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-indigo-800/70 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
          <Rocket className="w-4 h-4" /> Autonomous Development Workflow (26-Step Governed Pipeline)
        </div>
        <p className="text-xs text-slate-400">
          Submit a business objective to register a Requirement, run Knowledge Graph Impact Analysis, generate an Epic, and gate on TDRC approval.
        </p>
        <div className="flex gap-2">
          <input value={objective} onChange={(e) => setObjective(e.target.value)} className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-xs" />
          <button onClick={runWorkflow} className="px-4 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold">
            Launch Governed Workflow
          </button>
        </div>
        {wfResult && (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
            <div className="font-semibold text-emerald-300">
              Created {wfResult.requirement.req_code} & Epic {wfResult.epic.item_code} ({wfResult.impact_count} impacted entities)
            </div>
            <div className="space-y-1">
              {wfResult.stages.map((st: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between py-1 border-b border-slate-900 last:border-0">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${st.status === "completed" ? "text-emerald-400" : "text-amber-400"}`} />
                    <strong>{st.stage}</strong>: <span className="text-slate-400">{st.detail}</span>
                  </span>
                  <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-slate-900">{st.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Automatic System Discovery Connectors (Read-Only)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {conns.map((c) => (
            <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-sm font-semibold">{c.provider}</div>
                <div className="text-slate-400">{c.category} · {c.discovered_entities_count} entities · {c.read_only ? "Read-Only" : "RW"}</div>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/integrations/${c.id}/discover`, { method: "POST" });
                  load();
                }}
                className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-medium inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sync Now
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
