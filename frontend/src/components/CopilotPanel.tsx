"use client";

import React, { useState } from "react";
import { Sparkles, Send, X, Link2, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface EvidenceItem {
  entity_type: string;
  entity_id: string;
  label: string;
}

interface CopilotResponse {
  query: string;
  actor_role: string;
  timestamp: string;
  answer_markdown: string;
  evidence: EvidenceItem[];
  data_origin: string;
}

const PRESET_PROMPTS = [
  "Why did P99 latency increase after yesterday's deployment?",
  "Which AI agent is consuming the most tokens?",
  "What will break if I modify this database column?",
  "Which business rules are executed by payment APIs?",
  "Which projects are at risk of missing deadlines?",
];

export function CopilotPanel({
  open,
  onClose,
  onInspectEntity,
}: {
  open: boolean;
  onClose: () => void;
  onInspectEntity: (entityId: string, label: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<CopilotResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function submitQuery(text: string) {
    const q = text.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<CopilotResponse>("/copilot/query", {
        method: "POST",
        body: JSON.stringify({ query: q }),
      });
      setHistory((prev) => [res, ...prev]);
      setQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to query Copilot");
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="w-96 border-l border-slate-800 bg-slate-900/95 flex flex-col h-full shrink-0">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span className="font-semibold text-sm">Enterprise AI Copilot</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-slate-800 text-slate-400">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-800 space-y-2">
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitQuery(query)}
            placeholder="Ask across Knowledge Graph..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
          />
          <button
            onClick={() => submitQuery(query)}
            disabled={loading}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded text-xs font-medium flex items-center gap-1 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => submitQuery(p)}
              className="text-[11px] text-left px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/60 truncate max-w-full"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {error && <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-800 p-2 rounded">{error}</div>}
        {loading && <div className="text-xs text-indigo-300 animate-pulse">Querying Knowledge Graph & Telemetry...</div>}
        {history.length === 0 && !loading && (
          <div className="text-xs text-slate-400 p-2 leading-relaxed">
            Permission-aware assistant grounded in the Unified Engineering Knowledge Graph. Every answer cites entity links, timestamps, and evidence.
          </div>
        )}
        {history.map((item, idx) => (
          <div key={idx} className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-xs font-medium text-indigo-300">{item.query}</div>
            <pre className="text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
              {item.answer_markdown}
            </pre>
            {item.evidence.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                {item.evidence.map((ev, eIdx) => (
                  <button
                    key={eIdx}
                    onClick={() => onInspectEntity(ev.entity_id, ev.label)}
                    className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-800/70 hover:bg-indigo-900"
                  >
                    <Link2 className="w-3 h-3" />
                    {ev.entity_type}: {ev.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> {new Date(item.timestamp).toLocaleTimeString()}
              </span>
              <span>Role: {item.actor_role}</span>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
