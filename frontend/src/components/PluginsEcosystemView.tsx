"use client";

import React, { useEffect, useState } from "react";
import { Blocks, Sparkles, PlugZap, Activity, Terminal, ShieldAlert, RotateCcw, Power, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function PluginsEcosystemView() {
  const [tab, setTab] = useState<"marketplace" | "ai-builder" | "connector" | "observability" | "sdk">("marketplace");
  const [plugins, setPlugins] = useState<any[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [recentEvents, setRecentEvents] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [registryFilter, setRegistryFilter] = useState("");

  const [aiPrompt, setAiPrompt] = useState("Create a Kafka Event Stream layer plugin with schema validation and custom canvas icon");
  const [aiResult, setAiResult] = useState<any | null>(null);

  const [connName, setConnName] = useState("PagerDuty Incidents");
  const [connProtocol, setConnProtocol] = useState("REST / OpenAPI");
  const [connEndpoint, setConnEndpoint] = useState("https://api.pagerduty.com/openapi.json");
  const [connAdapter, setConnAdapter] = useState("none");
  const [connResult, setConnResult] = useState<any | null>(null);

  const [selectedTopic, setSelectedTopic] = useState("architecture.updated");

  const load = () => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (registryFilter) params.set("registry", registryFilter);
    apiFetch<any>(`/plugins/catalog?${params.toString()}`).then((res) => {
      setPlugins(res.plugins);
      setTopics(res.event_topics);
    });
    apiFetch<any>("/plugins/events").then((ev) => setRecentEvents(ev.recent_events));
  };

  useEffect(() => {
    load();
  }, [registryFilter]);

  async function lifecycle(id: string, action: string) {
    await apiFetch(`/plugins/${encodeURIComponent(id)}/lifecycle?action=${action}`, { method: "POST" });
    load();
  }

  async function buildWithAi() {
    const res = await apiFetch<any>("/plugins/ai-builder", {
      method: "POST",
      body: JSON.stringify({ prompt: aiPrompt }),
    });
    setAiResult(res);
    load();
  }

  async function buildConnector() {
    const res = await apiFetch<any>("/plugins/connector-builder", {
      method: "POST",
      body: JSON.stringify({ name: connName, protocol: connProtocol, endpoint: connEndpoint, adapter: connAdapter }),
    });
    setConnResult(res);
  }

  async function emitEvent() {
    await apiFetch("/plugins/events/emit", {
      method: "POST",
      body: JSON.stringify({ topic: selectedTopic, payload: { source: "plugin_console" } }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><Blocks className="w-5 h-5 text-indigo-400" /> Plugin Ecosystem & Extensibility Engine</h2>
          <p className="text-xs text-slate-400">Plugin-first marketplace, capability permissions, AI Plugin Builder, Universal Connector Builder, and typed Event Bus</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
          {[
            ["marketplace", "Marketplace & Installed"],
            ["ai-builder", "AI Plugin Builder"],
            ["connector", "Connector Builder"],
            ["observability", "Runtime & Event Bus"],
            ["sdk", "SDK & CLI"],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id as any)} className={`px-3 py-1 rounded ${tab === id ? "bg-indigo-600 text-white" : "text-slate-400"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "marketplace" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} placeholder="Search plugins..." className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5" />
            <select value={registryFilter} onChange={(e) => setRegistryFilter(e.target.value)} className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5">
              <option value="">All Registries</option>
              <option value="official">Official</option>
              <option value="community">Community</option>
              <option value="enterprise">Enterprise</option>
              <option value="ai_generated">AI Generated</option>
            </select>
            <button onClick={load} className="px-3 py-1.5 rounded bg-indigo-600 font-medium">Search</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plugins.map((p) => (
              <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{p.name}</div>
                    <div className="text-[11px] text-slate-400">{p.publisher} · v{p.version} · {p.plugin_type} · ★ {p.rating} ({p.installs.toLocaleString()})</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${p.verified ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                    {p.registry}
                  </span>
                </div>
                <p className="text-slate-300">{p.description}</p>
                <div className="flex flex-wrap gap-1">
                  {p.permissions.map((perm: string) => (
                    <span key={perm} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[10px] text-indigo-300">
                      {perm}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                  {!p.installed ? (
                    <button onClick={() => lifecycle(p.id, "install")} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-medium">Install</button>
                  ) : (
                    <>
                      <button onClick={() => lifecycle(p.id, p.enabled ? "disable" : "enable")} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
                        <Power className="w-3 h-3" /> {p.enabled ? "Disable" : "Enable"}
                      </button>
                      <button onClick={() => lifecycle(p.id, "rollback")} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
                        <RotateCcw className="w-3 h-3" /> Rollback
                      </button>
                      <button onClick={() => lifecycle(p.id, "emergency_disable")} className="px-2.5 py-1 rounded bg-rose-950 text-rose-300 border border-rose-800 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> Kill-Switch
                      </button>
                      <button onClick={() => lifecycle(p.id, "uninstall")} className="px-2.5 py-1 rounded bg-slate-950 text-slate-400 hover:text-rose-300 inline-flex items-center gap-1 ml-auto">
                        <Trash2 className="w-3 h-3" /> Uninstall
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "ai-builder" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm flex items-center gap-1.5 text-indigo-300"><Sparkles className="w-4 h-4" /> AI Plugin Builder Agent</div>
          <p className="text-slate-400">Describe a plugin in natural language. Generates manifest, least-privilege permissions, Python SDK handler, SKILL.md, and tests (never auto-publishes externally).</p>
          <div className="flex gap-2">
            <input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-2" />
            <button onClick={buildWithAi} className="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold">Generate & Install Locally</button>
          </div>
          {aiResult && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {Object.entries(aiResult.generated_files).map(([fname, content]: [string, any]) => (
                <div key={fname} className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="font-mono text-indigo-300 mb-1">{fname}</div>
                  <pre className="text-[10px] font-mono text-slate-300 overflow-x-auto">{content}</pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "connector" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm flex items-center gap-1.5 text-indigo-300"><PlugZap className="w-4 h-4" /> Universal Connector Builder</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={connName} onChange={(e) => setConnName(e.target.value)} placeholder="Connector Name" className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <select value={connProtocol} onChange={(e) => setConnProtocol(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
              <option>REST / OpenAPI</option>
              <option>GraphQL</option>
              <option>gRPC</option>
              <option>Webhook</option>
              <option>MCP Server</option>
              <option>SQL Database</option>
              <option>Event Stream / Kafka</option>
            </select>
            <select value={connAdapter} onChange={(e) => setConnAdapter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
              <option value="none">Native Connector</option>
              <option value="vscode">VS Code Adapter</option>
              <option value="figma">Figma Adapter</option>
              <option value="jenkins">Jenkins Adapter</option>
              <option value="grafana">Grafana Adapter</option>
            </select>
            <button onClick={buildConnector} className="px-3 py-1.5 rounded bg-indigo-600 font-semibold">Generate Scaffolding</button>
          </div>
          <input value={connEndpoint} onChange={(e) => setConnEndpoint(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 font-mono" />
          {connResult && (
            <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px] overflow-x-auto">{JSON.stringify(connResult, null, 2)}</pre>
          )}
        </div>
      )}

      {tab === "observability" && (
        <div className="space-y-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="font-semibold flex items-center gap-1.5"><Activity className="w-4 h-4 text-emerald-400" /> Plugin Runtime Observability & Quotas</div>
            {plugins.filter((p) => p.installed).map((p) => (
              <div key={p.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{p.name} <span className="text-slate-400">({p.runtime})</span></div>
                  <div className="text-slate-400">Breaker: {p.circuit_breaker} · Limits: {p.limits.cpu_millicores}m CPU / {p.limits.memory_mb}MB</div>
                </div>
                <div className="flex gap-4 font-mono">
                  <span>Execs: {p.metrics.executions}</span>
                  <span>P95: {p.metrics.p95_ms}ms</span>
                  <span>P99: {p.metrics.p99_ms}ms</span>
                  <span className="text-emerald-300">{p.metrics.success_rate_pct}% ok</span>
                  <span>${p.metrics.cost_usd.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="font-semibold">Typed Event Bus</div>
            <div className="flex gap-2">
              <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-3 py-1.5 font-mono">
                {topics.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <button onClick={emitEvent} className="px-3 py-1.5 rounded bg-indigo-600 font-medium">Emit Typed Event</button>
            </div>
            {recentEvents.map((ev) => (
              <div key={ev.event_id} className="bg-slate-950 border border-slate-800 rounded p-2 flex justify-between font-mono text-[11px]">
                <span className="text-indigo-300">{ev.topic}</span>
                <span className="text-slate-400">Delivered to {ev.delivered_to.length} active plugins</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "sdk" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold flex items-center gap-1.5"><Terminal className="w-4 h-4 text-indigo-400" /> Official Plugin SDKs & CLI</div>
          <p className="text-slate-400">Supported SDKs: TypeScript, Python, Go, Rust, plus HTTP, gRPC, Docker, WebAssembly, and MCP.</p>
          <pre className="bg-slate-950 border border-slate-800 rounded p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">{`engineeringos plugin create my-plugin
engineeringos plugin validate ./my-plugin
engineeringos plugin dev ./my-plugin
engineeringos plugin test ./my-plugin
engineeringos plugin build ./my-plugin
engineeringos plugin install ./my-plugin
engineeringos plugin publish ./my-plugin
engineeringos plugin disable my-plugin
engineeringos plugin uninstall my-plugin`}</pre>
        </div>
      )}
    </div>
  );
}
