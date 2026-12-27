"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Plus, Trash2, Save } from "lucide-react";
import { apiFetch } from "@/lib/api";

type WidgetType = "kpi" | "bar" | "line" | "donut" | "notes";

export function CustomDashboardView() {
  const [dashboards, setDashboards] = useState<any[]>([]);
  const [activeDash, setActiveDash] = useState<any | null>(null);
  const [datasources, setDatasources] = useState<any>({});
  const [newDashName, setNewDashName] = useState("");
  const [wTitle, setWTitle] = useState("New Custom Chart");
  const [wType, setWType] = useState<WidgetType>("bar");
  const [wSource, setWSource] = useState("service_costs");
  const [wNotes, setWNotes] = useState("Custom architecture or FinOps notes...");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = () => {
    Promise.all([
      apiFetch<any[]>("/dashboards"),
      apiFetch<any>("/dashboards/datasources"),
    ]).then(([ds, src]) => {
      setDashboards(ds);
      setDatasources(src);
      if (ds.length > 0 && !activeDash) setActiveDash(ds[0]);
    });
  };

  useEffect(() => {
    load();
  }, []);

  async function createDashboard() {
    if (!newDashName.trim()) return;
    const created = await apiFetch<any>("/dashboards", {
      method: "POST",
      body: JSON.stringify({ name: newDashName, widgets: [] }),
    });
    setNewDashName("");
    setActiveDash(created);
    load();
  }

  async function saveActiveDashboard(updatedWidgets: any[]) {
    if (!activeDash) return;
    const next = { ...activeDash, widgets: updatedWidgets };
    setActiveDash(next);
    await apiFetch(`/dashboards/${activeDash.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: activeDash.name, description: activeDash.description || "", widgets: updatedWidgets }),
    });
    setSavedMsg("Dashboard saved");
    setTimeout(() => setSavedMsg(null), 2000);
  }

  function addWidget() {
    if (!activeDash) return;
    const w = {
      id: `w-${Date.now()}`,
      type: wType,
      title: wTitle || "Custom Widget",
      datasource: wSource,
      notes: wType === "notes" ? wNotes : undefined,
      span: wType === "kpi" || wType === "donut" ? 1 : 2,
    };
    saveActiveDashboard([...(activeDash.widgets || []), w]);
  }

  function removeWidget(id: string) {
    if (!activeDash) return;
    saveActiveDashboard((activeDash.widgets || []).filter((w: any) => w.id !== id));
  }

  function renderWidgetBody(w: any) {
    if (w.type === "notes") {
      return <div className="text-xs text-slate-300 whitespace-pre-wrap">{w.notes || "No notes"}</div>;
    }
    const raw = datasources[w.datasource];
    if (!raw) return <div className="text-xs text-slate-500">No data</div>;

    if (w.type === "kpi") {
      const val = typeof raw.value !== "undefined" ? raw.value : Array.isArray(raw) ? raw.length : 0;
      return <div className="text-3xl font-bold text-indigo-300 mt-2">{val} <span className="text-xs text-slate-400">{raw.unit || ""}</span></div>;
    }

    const series: Array<{ label: string; value: number }> = Array.isArray(raw) ? raw : [];
    const maxVal = Math.max(...series.map((s) => Number(s.value) || 0), 1);

    if (w.type === "bar") {
      return (
        <div className="space-y-2 mt-2">
          {series.map((s) => (
            <div key={s.label} className="space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-300 truncate max-w-[180px]">{s.label}</span>
                <span className="font-mono text-indigo-300">{s.value}</span>
              </div>
              <div className="h-2 bg-slate-950 rounded overflow-hidden">
                <div className="h-full bg-indigo-500" style={{ width: `${(Number(s.value) / maxVal) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (w.type === "line") {
      const pts = series.map((s, idx) => {
        const x = series.length > 1 ? (idx / (series.length - 1)) * 260 + 20 : 140;
        const y = 85 - (Number(s.value) / maxVal) * 65;
        return `${x},${y}`;
      }).join(" ");
      return (
        <div className="mt-2">
          <svg viewBox="0 0 300 100" className="w-full h-24 bg-slate-950 rounded border border-slate-800">
            <polyline fill="none" stroke="#34d399" strokeWidth="2.5" points={pts} />
          </svg>
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            {series.map((s) => <span key={s.label}>{s.label}: {s.value}</span>)}
          </div>
        </div>
      );
    }

    if (w.type === "donut") {
      return (
        <div className="space-y-1.5 mt-2 text-xs">
          {series.map((s) => (
            <div key={s.label} className="flex items-center justify-between bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
              <span>{s.label}</span>
              <span className="font-mono font-semibold text-emerald-300">{s.value}</span>
            </div>
          ))}
        </div>
      );
    }

    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><BarChart3 className="w-5 h-5 text-indigo-400" /> Custom Dashboards & Charts</h2>
          <p className="text-xs text-slate-400">Build custom dashboards with Bar, Line, Donut, KPI, and Notes widgets bound to live platform data</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {savedMsg && <span className="text-emerald-300">{savedMsg}</span>}
          <select
            value={activeDash?.id || ""}
            onChange={(e) => setActiveDash(dashboards.find((d) => d.id === e.target.value) || null)}
            className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
          >
            {dashboards.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <input value={newDashName} onChange={(e) => setNewDashName(e.target.value)} placeholder="New dashboard name..." className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5" />
          <button onClick={createDashboard} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-medium inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Create</button>
        </div>
      </div>

      {/* Add Widget Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-300 mr-1">Add Widget:</span>
        <input value={wTitle} onChange={(e) => setWTitle(e.target.value)} placeholder="Widget title" className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
        <select value={wType} onChange={(e) => setWType(e.target.value as WidgetType)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
          <option value="bar">Bar Chart</option>
          <option value="line">Line Chart</option>
          <option value="donut">Breakdown Card</option>
          <option value="kpi">KPI Card</option>
          <option value="notes">Custom Notes</option>
        </select>
        {wType !== "notes" ? (
          <select value={wSource} onChange={(e) => setWSource(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
            <option value="service_costs">Service Costs ($)</option>
            <option value="deploy_p95">Deployment P95 Latency</option>
            <option value="work_distribution">Human vs AI Work</option>
            <option value="finops_breakdown">FinOps Breakdown</option>
            <option value="services_count">Active Services Count</option>
          </select>
        ) : (
          <input value={wNotes} onChange={(e) => setWNotes(e.target.value)} placeholder="Notes..." className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
        )}
        <button onClick={addWidget} className="px-3 py-1.5 rounded bg-emerald-600 text-slate-950 font-semibold inline-flex items-center gap-1">
          <Save className="w-3.5 h-3.5" /> Add & Save
        </button>
      </div>

      {activeDash && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(activeDash.widgets || []).map((w: any) => (
            <div key={w.id} className={`bg-slate-900 border border-slate-800 rounded-xl p-4 ${w.span === 2 ? "md:col-span-2" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{w.title}</span>
                <button onClick={() => removeWidget(w.id)} className="text-slate-500 hover:text-rose-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {renderWidgetBody(w)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
