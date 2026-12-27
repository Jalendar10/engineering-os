"use client";

import React, { useEffect, useState } from "react";
import { Search, ArrowRight, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { NAV_ITEMS } from "@/lib/navigation";

interface SearchResult {
  id: string;
  entity_type: string;
  entity_id: string;
  name: string;
  summary: string;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onInspectEntity,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (moduleId: string) => void;
  onInspectEntity: (entityId: string, label: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      try {
        const res = await apiFetch<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(query)}`);
        setResults(res.results);
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [query, open]);

  if (!open) return null;

  const filteredModules = NAV_ITEMS.filter(
    (m) =>
      m.label.toLowerCase().includes(query.toLowerCase()) ||
      m.code.includes(query)
  ).slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center px-4 py-3 border-b border-slate-800 gap-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Knowledge Graph entities, services, rules, or jump to module..."
            className="flex-1 bg-transparent text-sm focus:outline-none text-slate-100"
          />
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {results.length > 0 && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400 px-2 mb-1.5">
                Knowledge Graph Entities
              </div>
              <div className="space-y-1">
                {results.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      onInspectEntity(r.entity_id, r.name);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-slate-100">{r.name}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-md">{r.summary}</div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                      {r.entity_type}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400 px-2 mb-1.5">
              Modules
            </div>
            <div className="grid grid-cols-2 gap-1">
              {filteredModules.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    onNavigate(m.id);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-lg hover:bg-slate-800 flex items-center justify-between text-xs text-slate-200"
                >
                  <span>
                    <span className="text-slate-500 mr-2">{m.code}</span>
                    {m.label}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
