"use client";

import React, { useEffect, useState } from "react";
import {
  Link2,
  Plus,
  Shield,
  Server,
  KeyRound,
  Inbox,
  Activity,
  Zap,
  Wrench,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type HubScreen =
  | "accounts"
  | "add"
  | "tools"
  | "mcp"
  | "matrix"
  | "designer"
  | "triggers"
  | "vault"
  | "approvals"
  | "history"
  | "performance"
  | "policies";

export function IntegrationHubView() {
  const [hub, setHub] = useState<any | null>(null);
  const [screen, setScreen] = useState<HubScreen>("accounts");
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [toolSearch, setToolSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Add connection form
  const [cName, setCName] = useState("");
  const [cProvider, setCProvider] = useState("Jira");
  const [cProtocol, setCProtocol] = useState("REST");
  const [cScope, setCScope] = useState("project");

  // Trigger form
  const [tName, setTName] = useState("");
  const [tEvent, setTEvent] = useState("github.pr.merged");
  const [tAgent, setTAgent] = useState("AGT-TEST-03");

  const load = () => apiFetch<any>("/hub/overview").then(setHub);
  useEffect(() => {
    load();
  }, []);

  if (!hub) return <div className="text-xs text-slate-400">Loading Universal Integration Hub...</div>;

  async function addConnection() {
    if (!cName.trim()) return;
    await apiFetch("/hub/connections", {
      method: "POST",
      body: JSON.stringify({
        name: cName,
        provider: cProvider,
        protocol: cProtocol,
        scope: cScope,
        environment: "production",
        assigned_agents: ["AGT-ARCH-01"],
      }),
    });
    setCName("");
    setScreen("accounts");
    load();
  }

  async function connAction(id: string, action: string) {
    const res = await apiFetch<any>(`/hub/connections/${id}/action?action=${action}`, { method: "POST" });
    setStatusMsg(`${action}: ${JSON.stringify(res.blast_radius || res.connectivity || "ok")}`);
    load();
  }

  async function invokeGateway(agentId: string, toolId: string) {
    const res = await apiFetch<any>("/hub/gateway/invoke", {
      method: "POST",
      body: JSON.stringify({ agent_id: agentId, tool_id: toolId, inputs: { token: "secret-demo", repo: "payment-gateway-svc" } }),
    });
    setStatusMsg(`Gateway -> ${res.status} (${res.execution_id || res.reason})`);
    load();
  }

  async function decideApproval(id: string, decision: "approved" | "rejected") {
    await apiFetch(`/hub/approvals/${id}/decide?decision=${decision}`, { method: "POST" });
    load();
  }

  async function createTrigger() {
    if (!tName.trim()) return;
    await apiFetch("/hub/triggers", {
      method: "POST",
      body: JSON.stringify({ name: tName, event_type: tEvent, target_agent: tAgent }),
    });
    setTName("");
    load();
  }

  const filteredTools = hub.tools.filter(
    (t: any) =>
      t.name.toLowerCase().includes(toolSearch.toLowerCase()) ||
      t.description.toLowerCase().includes(toolSearch.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Link2 className="w-5 h-5 text-indigo-400" /> Universal Integration Hub & Agent Connection Manager
          </h2>
          <p className="text-xs text-slate-400">
            Centralized Tool Gateway, OAuth/Vault Isolation, MCP Registry, Permission Matrix, Visual Designer, and Approval Inbox
          </p>
        </div>
        {statusMsg && <span className="text-xs px-2.5 py-1 rounded bg-indigo-950 text-indigo-200 border border-indigo-700">{statusMsg}</span>}
      </div>

      {/* Sub-navigation across Integration Hub screens */}
      <div className="flex flex-wrap gap-1 bg-slate-900 p-1.5 rounded-xl border border-slate-800 text-[11px]">
        {[
          ["accounts", "Connected Accounts"],
          ["add", "+ Add Connection"],
          ["tools", "Tool Registry"],
          ["mcp", "MCP Servers"],
          ["matrix", "Permission Matrix"],
          ["designer", "Visual Connection Designer"],
          ["triggers", "Workflow Triggers"],
          ["vault", "Credential Vault"],
          ["approvals", `Approval Inbox (${hub.approval_inbox.filter((a: any) => a.status === "pending").length})`],
          ["history", "Tool Executions"],
          ["performance", "Performance"],
          ["policies", "Org Policies"],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setScreen(id as HubScreen)}
            className={`px-2.5 py-1 rounded ${screen === id ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:bg-slate-800"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {screen === "accounts" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {hub.connections.map((c: any) => (
            <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-semibold">{c.name}</div>
                  <div className="text-slate-400">{c.provider} · {c.protocol} · Scope: <span className="text-indigo-300">{c.scope}</span> · {c.environment}</div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${c.status === "healthy" || c.status === "connected" ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                  {c.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">Assigned Agents: {(c.assigned_agents || []).join(", ") || "None"}</div>
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                <button onClick={() => connAction(c.id, "test")} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">Test</button>
                <button onClick={() => connAction(c.id, "rotate")} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">Rotate</button>
                <button onClick={() => connAction(c.id, "refresh")} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">Refresh</button>
                <button onClick={() => connAction(c.id, c.status === "disabled" ? "enable" : "disable")} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
                  {c.status === "disabled" ? "Enable" : "Disable"}
                </button>
                <button onClick={() => connAction(c.id, "revoke")} className="px-2 py-1 rounded bg-rose-950 text-rose-300 border border-rose-800">Revoke</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {screen === "add" && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="text-sm font-semibold">One-Click Database, Cloud & App Templates (FDE Quick Connect)</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {(hub.provider_templates || []).map((tpl: any) => (
                <button
                  key={tpl.provider}
                  onClick={() => {
                    setCName(`${tpl.provider} (${tpl.category})`);
                    setCProvider(tpl.provider);
                    setCProtocol(tpl.protocol);
                  }}
                  className="text-left p-2.5 rounded-lg bg-slate-950 hover:bg-indigo-950/60 border border-slate-800 hover:border-indigo-600"
                >
                  <div className="font-semibold text-slate-100">{tpl.provider}</div>
                  <div className="text-[10px] text-slate-400">{tpl.category} · {tpl.protocol}</div>
                  <div className="text-[10px] text-indigo-300">{tpl.default_auth}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 max-w-xl space-y-3">
            <div className="text-sm font-semibold flex items-center gap-1.5"><Plus className="w-4 h-4 text-indigo-400" /> Configure & Connect</div>
            <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Connection Name (e.g. Snowflake Analytics)" className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2" />
            <div className="grid grid-cols-3 gap-2">
              <input value={cProvider} onChange={(e) => setCProvider(e.target.value)} placeholder="Provider" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
              <select value={cProtocol} onChange={(e) => setCProtocol(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                {hub.protocols.map((p: string) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select value={cScope} onChange={(e) => setCScope(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5">
                {hub.scopes.map((s: string) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <button onClick={addConnection} className="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold">Authenticate & Connect</button>
          </div>
        </div>
      )}

      {screen === "tools" && (
        <div className="space-y-3 text-xs">
          <input value={toolSearch} onChange={(e) => setToolSearch(e.target.value)} placeholder="Semantic tool search..." className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTools.map((t: any) => (
              <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-indigo-300">{t.name}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${t.risk === "high" ? "bg-rose-950 text-rose-300" : "bg-slate-800"}`}>
                    {t.action_class} · {t.risk}
                  </span>
                </div>
                <div className="text-slate-400">{t.description}</div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => invokeGateway("AGT-ARCH-01", t.id)} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-medium">
                    Test via Gateway
                  </button>
                  {!t.is_mcp_published && (
                    <button
                      onClick={async () => {
                        await apiFetch(`/hub/tools/${t.id}/publish-mcp`, { method: "POST" });
                        load();
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700"
                    >
                      Publish as MCP Tool
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {screen === "mcp" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {hub.mcp_servers.map((m: any) => (
            <div key={m.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold flex items-center gap-1.5"><Server className="w-4 h-4 text-indigo-400" /> {m.name}</span>
                <button
                  onClick={async () => {
                    await apiFetch(`/hub/mcp/${m.id}/toggle`, { method: "POST" });
                    load();
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${m.enabled ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}`}
                >
                  {m.enabled ? "Enabled" : "Disabled"}
                </button>
              </div>
              <div className="text-slate-400">{m.deployment} · <code>{m.endpoint}</code> · {m.auth_method}</div>
              <div>Tools: <span className="font-mono text-indigo-300">{m.tools.join(", ")}</span></div>
              <div>Resources: <span className="font-mono text-slate-300">{m.resources.join(", ")}</span></div>
            </div>
          ))}
        </div>
      )}

      {screen === "matrix" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-3">
          <div className="font-semibold">Connection Permission Matrix (Action Classifications & Approval Gates)</div>
          <div className="flex flex-wrap gap-1.5">
            {hub.action_classes.map((a: string) => (
              <span key={a} className={`px-2.5 py-1 rounded border font-mono ${hub.org_policies.require_approval_for_actions.includes(a) ? "bg-amber-950/50 border-amber-700 text-amber-300" : "bg-slate-950 border-slate-800 text-slate-300"}`}>
                {a} {hub.org_policies.require_approval_for_actions.includes(a) ? "(HITL Required)" : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {screen === "designer" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold">Visual Connection Designer (Click an edge to inspect permissions & latency)</div>
          <svg viewBox="0 0 860 220" className="w-full h-56 bg-slate-950 rounded-lg border border-slate-800">
            <line x1="200" y1="110" x2="360" y2="60" stroke="#6366f1" strokeWidth="3" className="cursor-pointer" onClick={() => setSelectedEdge("AGT-ARCH-01 -> Universal Tool Gateway (JWT + Vault Injection, 12ms)")} />
            <line x1="530" y1="60" x2="670" y2="50" stroke="#10b981" strokeWidth="3" className="cursor-pointer" onClick={() => setSelectedEdge("Gateway -> GitHub Enterprise (repository.read, 48ms P50)")} />
            <line x1="530" y1="60" x2="670" y2="155" stroke="#f59e0b" strokeWidth="3" className="cursor-pointer" onClick={() => setSelectedEdge("Gateway -> PostgreSQL Ledger (database.metadata.read, 4ms P50)")} />
            <rect x="30" y="80" width="170" height="56" rx="8" fill="#0f172a" stroke="#6366f1" />
            <text x="115" y="112" fill="#f8fafc" fontSize="11" textAnchor="middle">AI Agent (AGT-ARCH-01)</text>
            <rect x="360" y="32" width="170" height="56" rx="8" fill="#1e1b4b" stroke="#818cf8" />
            <text x="445" y="64" fill="#e0e7ff" fontSize="11" textAnchor="middle">Universal Tool Gateway</text>
            <rect x="670" y="20" width="170" height="56" rx="8" fill="#0f172a" stroke="#10b981" />
            <text x="755" y="52" fill="#f8fafc" fontSize="11" textAnchor="middle">GitHub MCP / REST</text>
            <rect x="670" y="125" width="170" height="56" rx="8" fill="#0f172a" stroke="#f59e0b" />
            <text x="755" y="157" fill="#f8fafc" fontSize="11" textAnchor="middle">PostgreSQL Ledger</text>
          </svg>
          {selectedEdge && <div className="p-2.5 rounded bg-slate-950 border border-indigo-700 text-indigo-200">{selectedEdge}</div>}
        </div>
      )}

      {screen === "triggers" && (
        <div className="space-y-3 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-2">
            <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Trigger rule name..." className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <select value={tEvent} onChange={(e) => setTEvent(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 font-mono">
              {hub.event_triggers.map((ev: string) => <option key={ev} value={ev}>{ev}</option>)}
            </select>
            <input value={tAgent} onChange={(e) => setTAgent(e.target.value)} className="w-32 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 font-mono" />
            <button onClick={createTrigger} className="px-3 py-1.5 rounded bg-indigo-600 font-medium">Add Trigger</button>
          </div>
          {hub.triggers.map((tr: any) => (
            <div key={tr.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-amber-400" /> {tr.name}</div>
                <div className="text-slate-400 font-mono">{tr.event_type} → {tr.target_agent} (dedup {tr.deduplicate_window_sec}s · untrusted payload isolated)</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">Active</span>
            </div>
          ))}
        </div>
      )}

      {screen === "vault" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 text-xs">
          {hub.connections.map((c: any) => (
            <div key={c.id} className="p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5 text-amber-400" /> {c.vault_secret_ref}</div>
                <div className="text-slate-400">Connection: {c.name} · Raw secret never exposed to agents</div>
              </div>
              <button onClick={() => connAction(c.id, "rotate")} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> Rotate Key
              </button>
            </div>
          ))}
        </div>
      )}

      {screen === "approvals" && (
        <div className="space-y-2 text-xs">
          {hub.approval_inbox.length === 0 && <div className="text-slate-400 bg-slate-900 border border-slate-800 rounded-xl p-4">No pending approvals. Invoke a high-risk tool in Tool Registry to test the Approval Inbox.</div>}
          {hub.approval_inbox.map((a: any) => (
            <div key={a.approval_id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold flex items-center gap-1.5"><Inbox className="w-4 h-4 text-amber-400" /> {a.tool_name} ({a.action_class})</div>
                <div className="text-slate-400">Agent: {a.agent_id} · Risk: {a.risk} · Status: {a.status}</div>
              </div>
              {a.status === "pending" && (
                <div className="flex gap-2">
                  <button onClick={() => decideApproval(a.approval_id, "approved")} className="px-3 py-1 rounded bg-emerald-600 text-slate-950 font-semibold">Approve</button>
                  <button onClick={() => decideApproval(a.approval_id, "rejected")} className="px-3 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {screen === "history" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 text-xs">
          {hub.executions.map((ex: any) => (
            <div key={ex.execution_id} className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-indigo-300 mr-2">{ex.trace_id}</span>
                <strong>{ex.tool_id}</strong> by {ex.agent_id} ({ex.auth_decision})
              </div>
              <div className="font-mono text-slate-400">{ex.duration_ms}ms · ${ex.cost_usd} · {ex.status}</div>
            </div>
          ))}
        </div>
      )}

      {screen === "performance" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {hub.connections.map((c: any) => (
            <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-semibold flex items-center gap-1.5"><Activity className="w-4 h-4 text-emerald-400" /> {c.name}</div>
              <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2 rounded border border-slate-800 text-center">
                <div><div className="text-[10px] text-slate-500">P50</div><div className="font-semibold">{c.health.p50_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">P95</div><div className="font-semibold">{c.health.p95_ms}ms</div></div>
                <div><div className="text-[10px] text-slate-500">P99</div><div className="font-semibold text-amber-300">{c.health.p99_ms}ms</div></div>
              </div>
              <div className="text-slate-400">Success: {c.health.success_rate_pct}% · Availability: {c.health.availability_pct}%</div>
            </div>
          ))}
        </div>
      )}

      {screen === "policies" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
          <div className="font-semibold flex items-center gap-1.5"><Shield className="w-4 h-4 text-emerald-400" /> Organization Integration Policies</div>
          <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px]">{JSON.stringify(hub.org_policies, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
