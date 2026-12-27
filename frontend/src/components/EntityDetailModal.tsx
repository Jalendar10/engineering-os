"use client";

import React, { useEffect, useState } from "react";
import { X, Network, GitFork } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ImpactResponse {
  root: { id: string; entity_type: string; entity_id: string; name: string } | null;
  total_impacted: number;
  impacted_by_type: Record<string, Array<{ id: string; entity_type: string; entity_id: string; name: string; summary: string }>>;
  edges: Array<{ id: string; source: string; target: string; relationship_type: string; discovery_method: string; confidence: number }>;
}

export function EntityDetailModal({
  entityId,
  label,
  onClose,
}: {
  entityId: string | null;
  label: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<ImpactResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!entityId) return;
    setLoading(true);
    apiFetch<ImpactResponse>(`/graph/impact/${entityId}?depth=3`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [entityId]);

  if (!entityId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Network className="w-4 h-4 text-indigo-400" />
            <div>
              <div className="text-sm font-semibold text-slate-100">{label}</div>
              <div className="text-[11px] text-slate-400">
                Knowledge Graph Entity & Blast Radius ({data?.root?.entity_type || "Entity"})
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-800 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {loading && <div className="text-xs text-indigo-300">Traversing Knowledge Graph...</div>}
          {!loading && data && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Total Connected Entities</div>
                  <div className="text-xl font-bold text-slate-100">{data.total_impacted}</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Graph Relationships</div>
                  <div className="text-xl font-bold text-slate-100">{data.edges.length}</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-[11px] text-slate-400">Entity ID</div>
                  <div className="text-xs font-mono text-slate-300 truncate mt-1">{entityId}</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Connected Entities by Type
                </h4>
                <div className="space-y-2">
                  {Object.entries(data.impacted_by_type).map(([type, nodes]) => (
                    <div key={type} className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                      <div className="text-xs font-semibold text-indigo-300 mb-1.5">
                        {type} ({nodes.length})
                      </div>
                      <div className="space-y-1">
                        {nodes.map((n) => (
                          <div key={n.id} className="text-xs text-slate-200 flex justify-between">
                            <span>{n.name}</span>
                            <span className="text-slate-500 truncate max-w-xs">{n.summary}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {Object.keys(data.impacted_by_type).length === 0 && (
                    <div className="text-xs text-slate-500">No downstream/upstream graph links found for this entity.</div>
                  )}
                </div>
              </div>

              {data.edges.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <GitFork className="w-3.5 h-3.5" /> Provenance & Relationship Edges
                  </h4>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg divide-y divide-slate-800/70">
                    {data.edges.slice(0, 12).map((e) => (
                      <div key={e.id} className="px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-mono text-indigo-300">{e.relationship_type}</span>
                        <span className="text-slate-400">
                          {e.discovery_method} · confidence {(e.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
