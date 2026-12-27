"use client";

import React, { useEffect, useState } from "react";
import {
  FolderPlus,
  Star,
  Copy,
  Archive,
  RotateCcw,
  Save,
  Download,
  Upload,
  Plus,
  Undo2,
  Redo2,
  Sparkles,
  Database,
  GitFork,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Layers,
  Table2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type ProjectTab = "overview" | "design" | "database" | "mapping" | "agents" | "build" | "activity";
type DesignMode = "explain" | "edit" | "review";

export function ProjectWorkspaceView() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [activeWsId, setActiveWsId] = useState<string>("");
  const [projects, setProjects] = useState<any[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  // Create Project form
  const [newProjName, setNewProjName] = useState("");
  const [creationSource, setCreationSource] = useState("blank");
  const [importXmlText, setImportXmlText] = useState("");

  // Active Project state
  const [openProject, setOpenProject] = useState<any | null>(null);
  const [tab, setTab] = useState<ProjectTab>("design");
  const [mode, setMode] = useState<DesignMode>("edit");
  const [shapes, setShapes] = useState<Record<string, any>>({});
  const [shapeSearch, setShapeSearch] = useState("");

  // Canvas state
  const [pages, setPages] = useState<any[]>([]);
  const [activePageId, setActivePageId] = useState("page-1");
  const [entities, setEntities] = useState<any[]>([]);
  const [occurrences, setOccurrences] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [layers, setLayers] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);
  const [mappings, setMappings] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [revisions, setRevisions] = useState<any[]>([]);

  const [selectedOccId, setSelectedOccId] = useState<string | null>(null);
  const [connectSrcOccId, setConnectSrcOccId] = useState<string | null>(null);
  const [showTableView, setShowTableView] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Saved");
  const [undoStack, setUndoStack] = useState<any[]>([]);
  const [redoStack, setRedoStack] = useState<any[]>([]);

  // Database 3-action linker state
  const [joinType, setJoinType] = useState("LEFT JOIN");
  const [joinPreview, setJoinPreview] = useState<any | null>(null);
  const [fkPreview, setFkPreview] = useState<any | null>(null);

  // Mapping & Impact state
  const [mapValidation, setMapValidation] = useState<any | null>(null);
  const [impactReport, setImpactReport] = useState<any | null>(null);
  const [newSrcField, setNewSrcField] = useState("POST /payments.amount");
  const [newTgtField, setNewTgtField] = useState("payments.amount");
  const [newOp, setNewOp] = useState("Parameterized DECIMAL(18,2) insert");

  // Agent & Export state
  const [agentOutput, setAgentOutput] = useState<any | null>(null);
  const [drawioModalXml, setDrawioModalXml] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<any | null>(null);
  const [commentText, setCommentText] = useState("");
  const [namedVersionLabel, setNamedVersionLabel] = useState("");

  useEffect(() => {
    apiFetch<any[]>("/workspaces").then((ws) => {
      setWorkspaces(ws);
      if (ws.length > 0) setActiveWsId(ws[0].id);
    });
  }, []);

  const loadProjects = (wsId: string) => {
    if (!wsId) return;
    apiFetch<any[]>(`/workspaces/${wsId}/projects?include_archived=${showArchived}`).then(setProjects);
  };

  useEffect(() => {
    loadProjects(activeWsId);
  }, [activeWsId, showArchived]);

  async function openProjectById(pid: string) {
    const [data, shp, revs] = await Promise.all([
      apiFetch<any>(`/projects/${pid}`),
      apiFetch<any>(`/projects/${pid}/shapes`),
      apiFetch<any[]>(`/projects/${pid}/revisions`),
    ]);
    setOpenProject(data);
    setShapes(shp.libraries || {});
    setRevisions(revs);
    if (data.revision) {
      setPages(data.revision.pages || [{ id: "page-1", name: "Architecture" }]);
      setActivePageId(data.revision.pages?.[0]?.id || "page-1");
      setEntities(data.revision.entities || []);
      setOccurrences(data.revision.occurrences || []);
      setRelationships(data.revision.relationships || []);
      setLayers(data.revision.layers || []);
      setTables(data.revision.tables || []);
      setMappings(data.revision.mappings || []);
      setComments(data.revision.comments || []);
    }
    setSaveStatus("Loaded last saved canvas");
  }

  async function createProject() {
    if (!newProjName.trim() || !activeWsId) return;
    const res = await apiFetch<any>(`/workspaces/${activeWsId}/projects`, {
      method: "POST",
      body: JSON.stringify({
        name: newProjName,
        creation_source: creationSource,
        drawio_xml: creationSource === "import_diagram" ? importXmlText : undefined,
      }),
    });
    setNewProjName("");
    loadProjects(activeWsId);
    openProjectById(res.id);
  }

  async function persistCanvas(
    nextPages = pages,
    nextEntities = entities,
    nextOccs = occurrences,
    nextRels = relationships,
    nextLayers = layers,
    nextTables = tables,
    nextMappings = mappings
  ) {
    if (!openProject) return;
    setSaveStatus("Saving...");
    try {
      await apiFetch(`/projects/${openProject.project.id}/canvas`, {
        method: "PUT",
        body: JSON.stringify({
          expected_revision_id: openProject.project.active_revision_id,
          pages: nextPages,
          entities: nextEntities,
          occurrences: nextOccs,
          relationships: nextRels,
          layers: nextLayers,
          tables: nextTables,
          joins: [],
          mappings: nextMappings,
        }),
      });
      setSaveStatus("Autosaved");
    } catch (err) {
      setSaveStatus(err instanceof Error ? err.message : "Save failed");
    }
  }

  function addShapeToCanvas(kind: string, provider: string, pluginId: string) {
    setUndoStack((u) => [...u.slice(-10), { entities, occurrences, relationships }]);
    const eid = `ent-${Date.now()}-${Math.floor(Math.random() * 100)}`;
    const oid = `occ-${Date.now()}-${Math.floor(Math.random() * 100)}`;
    const newEnt = {
      id: eid,
      display_name: `${kind} (${provider.toUpperCase()})`,
      kind,
      provider,
      plugin_id: pluginId,
      owner: openProject?.project?.current_user_role || "editor",
      revision: 1,
      resource_status: "proposed",
    };
    const newOcc = {
      id: oid,
      entity_id: eid,
      page_id: activePageId,
      layer_id: provider === "database" ? "database" : provider === "ai" ? "code_agents" : "system",
      x: 80 + (occurrences.length % 4) * 200,
      y: 70 + Math.floor(occurrences.length / 4) * 110,
      width: 165,
      height: 58,
      locked: false,
    };
    const nextE = [...entities, newEnt];
    const nextO = [...occurrences, newOcc];
    setEntities(nextE);
    setOccurrences(nextO);
    setSelectedOccId(oid);
    persistCanvas(pages, nextE, nextO, relationships, layers, tables, mappings);
  }

  function handleOccClick(occId: string) {
    if (connectSrcOccId && connectSrcOccId !== occId) {
      const rel = {
        id: `rel-${Date.now()}`,
        page_id: activePageId,
        source_occ_id: connectSrcOccId,
        target_occ_id: occId,
        label: "calls / sends",
        kind: "runtime_call",
        provenance: "manual",
        verification_status: "proposed",
      };
      const nextR = [...relationships, rel];
      setRelationships(nextR);
      setConnectSrcOccId(null);
      persistCanvas(pages, entities, occurrences, nextR, layers, tables, mappings);
      return;
    }
    setSelectedOccId(occId);
  }

  function addPage() {
    const pid = `page-${pages.length + 1}`;
    const nextP = [...pages, { id: pid, name: `Alternative Page ${pages.length + 1}` }];
    setPages(nextP);
    setActivePageId(pid);
    persistCanvas(nextP, entities, occurrences, relationships, layers, tables, mappings);
  }

  async function runExportDrawio() {
    const res = await apiFetch<any>(`/projects/${openProject.project.id}/export/drawio`);
    setDrawioModalXml(res.xml);
  }

  async function runImportDrawio() {
    if (!drawioModalXml) return;
    const res = await apiFetch<any>(`/projects/${openProject.project.id}/import/drawio`, {
      method: "POST",
      body: JSON.stringify({ xml: drawioModalXml }),
    });
    setImportSummary(res);
    openProjectById(openProject.project.id);
  }

  async function runAgent(agentType: string) {
    const selOcc = occurrences.find((o) => o.id === selectedOccId);
    const res = await apiFetch<any>(`/projects/${openProject.project.id}/agents/run`, {
      method: "POST",
      body: JSON.stringify({ agent_type: agentType, selected_entity_id: selOcc?.entity_id || null }),
    });
    setAgentOutput(res);
    openProjectById(openProject.project.id);
  }

  async function decidePatchOp(patchId: string, opId: string, accept: boolean) {
    await apiFetch(`/projects/${openProject.project.id}/patches/${patchId}/apply`, {
      method: "POST",
      body: JSON.stringify({
        accepted_op_ids: accept ? [opId] : [],
        rejected_op_ids: accept ? [] : [opId],
      }),
    });
    openProjectById(openProject.project.id);
  }

  // ---------- WORKSPACE & PROJECT LIST VIEW ----------
  if (!openProject) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Workspaces & Project Design Studio</h2>
            <p className="text-xs text-slate-400">Create a project (Blank requires only a name; no cloud credentials needed to draw) and reopen your last saved canvas</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <select value={activeWsId} onChange={(e) => setActiveWsId(e.target.value)} className="bg-slate-900 border border-slate-700 rounded px-3 py-1.5">
              {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-slate-400">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show Archived
            </label>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm flex items-center gap-1.5"><FolderPlus className="w-4 h-4 text-indigo-400" /> New Project</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={newProjName} onChange={(e) => setNewProjName(e.target.value)} placeholder="Project Name (e.g. Payment Review)" className="md:col-span-2 bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <select value={creationSource} onChange={(e) => setCreationSource(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
              <option value="blank">Blank (Private Draft, Unbound)</option>
              <option value="template">Starter Template</option>
              <option value="import_diagram">Import .drawio XML</option>
              <option value="import_repo">Import Repository</option>
              <option value="discover">Discover Connected Resources</option>
            </select>
            <button onClick={createProject} className="px-4 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold">Create & Open</button>
          </div>
          {creationSource === "import_diagram" && (
            <textarea value={importXmlText} onChange={(e) => setImportXmlText(e.target.value)} rows={3} placeholder="Paste .drawio XML..." className="w-full bg-slate-950 border border-slate-700 rounded p-2 font-mono text-[11px]" />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {projects.map((p) => (
            <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-start justify-between">
                <button onClick={() => openProjectById(p.id)} className="text-left">
                  <div className="text-sm font-semibold text-indigo-300 hover:underline">{p.name}</div>
                  <div className="text-[11px] text-slate-400">{p.visibility} · {p.status} · env: {p.environment}</div>
                </button>
                <button onClick={async () => { await apiFetch(`/projects/${p.id}/favorite`, { method: "POST" }); loadProjects(activeWsId); }} className={p.is_favorite ? "text-amber-400" : "text-slate-600"}>
                  <Star className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                <button onClick={() => openProjectById(p.id)} className="px-2.5 py-1 rounded bg-indigo-600 font-medium">Open Canvas</button>
                <button onClick={async () => { await apiFetch(`/projects/${p.id}/duplicate`, { method: "POST" }); loadProjects(activeWsId); }} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Copy className="w-3 h-3" /> Template</button>
                {p.status !== "archived" ? (
                  <button onClick={async () => { await apiFetch(`/projects/${p.id}/archive`, { method: "POST" }); loadProjects(activeWsId); }} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Archive className="w-3 h-3" /> Archive</button>
                ) : (
                  <button onClick={async () => { await apiFetch(`/projects/${p.id}/restore`, { method: "POST" }); loadProjects(activeWsId); }} className="px-2 py-1 rounded bg-emerald-950 text-emerald-300 inline-flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Restore</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- OPEN PROJECT 7-TAB WORKSPACE ----------
  const entityMap = Object.fromEntries(entities.map((e) => [e.id, e]));
  const visibleLayerIds = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const pageOccs = occurrences.filter((o) => o.page_id === activePageId && visibleLayerIds.has(o.layer_id));
  const pageOccIds = new Set(pageOccs.map((o) => o.id));
  const pageRels = relationships.filter((r) => r.page_id === activePageId && pageOccIds.has(r.source_occ_id) && pageOccIds.has(r.target_occ_id));
  const selectedOcc = occurrences.find((o) => o.id === selectedOccId) || null;
  const selectedEntity = selectedOcc ? entityMap[selectedOcc.entity_id] : null;

  return (
    <div className="space-y-3">
      {/* Header & 7 Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={() => setOpenProject(null)} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">← Projects</button>
          <span className="font-bold text-sm text-slate-100">{openProject.project.name}</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px]">{openProject.project.visibility} · {openProject.project.environment}</span>
          <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 text-[10px]">Role: {openProject.project.current_user_role}</span>
          <span className="text-emerald-400 text-[11px]">{saveStatus}</span>
        </div>

        <div className="flex flex-wrap gap-1">
          {(["overview", "design", "database", "mapping", "agents", "build", "activity"] as ProjectTab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-2.5 py-1 rounded capitalize ${tab === t ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:bg-slate-800"}`}>
              {t === "agents" ? "Agents & Plugins" : t === "build" ? "Build & Test" : t}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-sm">Project Overview</div>
            <div className="text-slate-400">Status: {openProject.project.status} · Environment: {openProject.project.environment}</div>
            <div className="text-slate-400">Entities: {entities.length} · Relationships: {relationships.length} · Mappings: {mappings.length}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-sm">Members & Roles (viewer / editor / reviewer / administrator)</div>
            {openProject.members.map((m: any) => (
              <div key={m.id} className="flex justify-between bg-slate-950 px-3 py-1.5 rounded border border-slate-800">
                <span>{m.email}</span>
                <span className="text-indigo-300 font-mono">{m.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: DESIGN (draw.io-style Canvas) */}
      {tab === "design" && (
        <div className="space-y-2">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              {(["explain", "edit", "review"] as DesignMode[]).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`px-2.5 py-1 rounded capitalize ${mode === m ? "bg-indigo-600 text-white" : "bg-slate-950 text-slate-400"}`}>{m}</button>
              ))}
              <button onClick={() => setShowTableView((v) => !v)} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1">
                <Table2 className="w-3.5 h-3.5" /> {showTableView ? "Canvas" : "Tabular View"}
              </button>
              <button onClick={() => setConnectSrcOccId(connectSrcOccId ? null : selectedOccId)} className={`px-2.5 py-1 rounded ${connectSrcOccId ? "bg-amber-600 text-slate-950 font-semibold" : "bg-slate-800"}`}>
                {connectSrcOccId ? "Click Target..." : "Connect Arrow"}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <input value={namedVersionLabel} onChange={(e) => setNamedVersionLabel(e.target.value)} placeholder="Version label..." className="bg-slate-950 border border-slate-700 rounded px-2 py-1 w-32" />
              <button
                onClick={async () => {
                  if (!namedVersionLabel.trim()) return;
                  await apiFetch(`/projects/${openProject.project.id}/revisions`, { method: "POST", body: JSON.stringify({ label: namedVersionLabel }) });
                  setNamedVersionLabel("");
                  openProjectById(openProject.project.id);
                }}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"
              >
                <Save className="w-3 h-3" /> Save Version
              </button>
              <button onClick={runExportDrawio} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 inline-flex items-center gap-1"><Download className="w-3 h-3" /> .drawio XML</button>
              <button onClick={() => window.print()} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700">PDF/Print</button>
            </div>
          </div>

          {drawioModalXml !== null && (
            <div className="bg-slate-900 border border-indigo-700 rounded-xl p-3 space-y-2 text-xs">
              <div className="flex justify-between font-semibold">
                <span>.drawio XML Export / Import Round-Trip</span>
                <button onClick={() => setDrawioModalXml(null)} className="text-slate-400">Close</button>
              </div>
              <textarea value={drawioModalXml} onChange={(e) => setDrawioModalXml(e.target.value)} rows={4} className="w-full bg-slate-950 border border-slate-800 rounded p-2 font-mono text-[10px]" />
              <div className="flex gap-2">
                <button onClick={runImportDrawio} className="px-3 py-1 rounded bg-indigo-600 font-medium inline-flex items-center gap-1"><Upload className="w-3 h-3" /> Re-import XML</button>
                {importSummary && <span className="text-emerald-300">Imported {importSummary.pages} page(s), {importSummary.nodes} node(s), {importSummary.connections} connection(s). Unsupported: {importSummary.unsupported_items.length}</span>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left Shape Library + Layers */}
            <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-3 text-xs max-h-[460px] overflow-y-auto">
              <input value={shapeSearch} onChange={(e) => setShapeSearch(e.target.value)} placeholder="Search shapes (ECS, Lambda, Azure, GCP...)" className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
              {Object.entries(shapes).map(([key, lib]: [string, any]) => {
                const matching = (lib.shapes || []).filter((s: string) => s.toLowerCase().includes(shapeSearch.toLowerCase()));
                if (matching.length === 0) return null;
                return (
                  <div key={key} className="space-y-1">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 flex justify-between">
                      <span>{lib.name}</span>
                      {!lib.enabled && <span className="text-amber-400">Plugin Disabled</span>}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {matching.map((s: string) => (
                        <button
                          key={s}
                          disabled={!lib.enabled}
                          onClick={() => addShapeToCanvas(s, key, lib.plugin_id)}
                          className="px-2 py-1 rounded bg-slate-950 hover:bg-indigo-950 border border-slate-800 text-[11px] disabled:opacity-40"
                        >
                          + {s}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 border-t border-slate-800 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Layers (4 Default + Overlays)</div>
                {layers.map((l) => (
                  <div key={l.id} className="flex items-center justify-between px-2 py-1 rounded bg-slate-950 text-[11px]">
                    <span>{l.name}</span>
                    <button onClick={() => setLayers((ls) => ls.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)))}>
                      {l.visible ? <Eye className="w-3 h-3 text-indigo-300" /> : <EyeOff className="w-3 h-3 text-slate-600" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Center Canvas + Multi-page tabs */}
            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col">
              <div className="flex items-center gap-1.5 mb-2 text-xs overflow-x-auto">
                {pages.map((pg) => (
                  <button key={pg.id} onClick={() => setActivePageId(pg.id)} className={`px-2.5 py-1 rounded ${activePageId === pg.id ? "bg-indigo-600 text-white" : "bg-slate-950 text-slate-400"}`}>
                    {pg.name}
                  </button>
                ))}
                <button onClick={addPage} className="px-2 py-1 rounded bg-slate-800 text-slate-300"><Plus className="w-3 h-3" /></button>
              </div>

              {showTableView ? (
                <div className="flex-1 overflow-auto text-xs bg-slate-950 rounded-lg border border-slate-800 p-2">
                  <table className="w-full text-left">
                    <thead><tr className="text-slate-400 border-b border-slate-800"><th className="p-2">Component</th><th className="p-2">Provider</th><th className="p-2">Kind</th><th className="p-2">Layer</th></tr></thead>
                    <tbody>
                      {pageOccs.map((o) => {
                        const ent = entityMap[o.entity_id];
                        return <tr key={o.id} className="border-b border-slate-900"><td className="p-2">{ent?.display_name}</td><td className="p-2">{ent?.provider}</td><td className="p-2">{ent?.kind}</td><td className="p-2">{o.layer_id}</td></tr>;
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <svg viewBox="0 0 820 400" className="w-full h-[400px] bg-slate-950 rounded-lg border border-slate-800">
                  <defs>
                    <marker id="proj-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                    </marker>
                  </defs>
                  {pageRels.map((r) => {
                    const s = pageOccs.find((o) => o.id === r.source_occ_id);
                    const t = pageOccs.find((o) => o.id === r.target_occ_id);
                    if (!s || !t) return null;
                    return (
                      <g key={r.id}>
                        <line x1={s.x + s.width} y1={s.y + s.height / 2} x2={t.x} y2={t.y + t.height / 2} stroke="#6366f1" strokeWidth="2" markerEnd="url(#proj-arrow)" />
                        <text x={(s.x + s.width + t.x) / 2} y={(s.y + t.y) / 2 + 18} fill="#94a3b8" fontSize="10" textAnchor="middle">{r.label}</text>
                      </g>
                    );
                  })}
                  {pageOccs.map((o) => {
                    const ent = entityMap[o.entity_id];
                    const pluginDisabled = ent?.plugin_id && shapes[ent.provider]?.enabled === false;
                    return (
                      <g key={o.id} onClick={() => handleOccClick(o.id)} className="cursor-pointer">
                        <rect x={o.x} y={o.y} width={o.width} height={o.height} rx="8" fill={pluginDisabled ? "#1e293b" : "#0f172a"} stroke={selectedOccId === o.id ? "#818cf8" : pluginDisabled ? "#f59e0b" : "#334155"} strokeWidth={selectedOccId === o.id ? 2.5 : 1.5} strokeDasharray={pluginDisabled ? "4 3" : undefined} />
                        <text x={o.x + 10} y={o.y + 24} fill="#f8fafc" fontSize="11" fontWeight="600">{ent?.display_name?.slice(0, 22)}</text>
                        <text x={o.x + 10} y={o.y + 42} fill={pluginDisabled ? "#fbbf24" : "#94a3b8"} fontSize="9.5">
                          {pluginDisabled ? "Plugin Disabled Placeholder" : `${ent?.provider} · ${ent?.kind}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Right Contextual Inspector */}
            <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-3 text-xs">
              <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">Inspector ({mode})</div>
              {selectedEntity ? (
                <div className="space-y-2.5">
                  <div className="font-bold text-sm">{selectedEntity.display_name}</div>
                  <div className="text-slate-400">ID: <code className="text-[10px]">{selectedEntity.id}</code></div>
                  <div className="text-slate-400">Status: <span className="text-amber-300">{selectedEntity.resource_status}</span></div>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                    <button onClick={() => runAgent("explain")} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-medium">Explain</button>
                    <button onClick={() => runAgent("mapping")} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700">Map</button>
                    <button onClick={() => runAgent("architecture")} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700">Propose</button>
                  </div>
                  {agentOutput && (
                    <div className="bg-slate-950 border border-slate-800 rounded p-2.5 space-y-1.5">
                      <div className="text-slate-200">{agentOutput.summary}</div>
                      {agentOutput.missing_evidence?.map((me: string, i: number) => (
                        <div key={i} className="text-amber-300 text-[11px]">⚠ Missing Evidence: {me}</div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-500">Select a shape on the canvas to inspect or run Explain/Map/Validate.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DATABASE (3-Action Join / FK / Logical Mapping) */}
      {tab === "database" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm flex items-center gap-1.5"><Database className="w-4 h-4 text-indigo-400" /> Database Designer & 3-Action Linker (`customers.id` → `payments.customer_id`)</div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={joinType} onChange={(e) => setJoinType(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5">
              <option value="LEFT JOIN">LEFT JOIN</option>
              <option value="INNER JOIN">INNER JOIN</option>
            </select>
            <button
              onClick={async () => {
                const res = await apiFetch<any>(`/projects/${openProject.project.id}/database/join-preview`, {
                  method: "POST",
                  body: JSON.stringify({ left_table: "customers", left_col: "id", right_table: "payments", right_col: "customer_id", join_type: joinType }),
                });
                setJoinPreview(res);
              }}
              className="px-3 py-1.5 rounded bg-indigo-600 font-medium"
            >
              1. Query Join (Preview SQL, No DDL)
            </button>
            <button
              onClick={async () => {
                const res = await apiFetch<any>(`/projects/${openProject.project.id}/database/fk-proposal`, {
                  method: "POST",
                  body: JSON.stringify({ left_table: "customers", left_col: "id", right_table: "payments", right_col: "customer_id" }),
                });
                setFkPreview(res);
              }}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700"
            >
              2. Propose Foreign Key Migration
            </button>
          </div>
          {joinPreview && (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="text-emerald-300 font-semibold">DDL Executed: {String(joinPreview.ddl_executed)} · Foreign Key Created: {String(joinPreview.foreign_key_created)}</div>
              <pre className="font-mono text-[11px] text-indigo-300">{joinPreview.sql_preview}</pre>
              <div className="text-slate-400">{joinPreview.explanation}</div>
              <pre className="font-mono text-[10px] text-slate-300">{JSON.stringify(joinPreview.sample_rows, null, 2)}</pre>
            </div>
          )}
          {fkPreview && (
            <div className="bg-slate-950 border border-amber-800 rounded-lg p-3 space-y-1">
              <div className="text-amber-300">{fkPreview.destructive_warning}</div>
              <pre className="font-mono text-[11px]">{fkPreview.up_sql}</pre>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MAPPING & IMPACT */}
      {tab === "mapping" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold text-sm flex items-center gap-1.5"><GitFork className="w-4 h-4 text-indigo-400" /> Field Mapping & Precision Impact Analysis</div>
          <div className="flex flex-wrap gap-2">
            <input value={newSrcField} onChange={(e) => setNewSrcField(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
            <input value={newOp} onChange={(e) => setNewOp(e.target.value)} className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
            <input value={newTgtField} onChange={(e) => setNewTgtField(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5" />
            <button
              onClick={() => {
                const nextM = [...mappings, { id: `m-${Date.now()}`, source_field: newSrcField, source_type: "DECIMAL(18,2)", operation: newOp, target_field: newTgtField, target_type: "DECIMAL(18,2)" }];
                setMappings(nextM);
                persistCanvas(pages, entities, occurrences, relationships, layers, tables, nextM);
              }}
              className="px-3 py-1.5 rounded bg-indigo-600 font-medium"
            >
              Add Mapping
            </button>
            <button onClick={async () => setMapValidation(await apiFetch(`/projects/${openProject.project.id}/mapping/validate`, { method: "POST" }))} className="px-3 py-1.5 rounded bg-slate-800">Validate Coverage</button>
            <button
              onClick={async () => setImpactReport(await apiFetch(`/projects/${openProject.project.id}/mapping/impact`, { method: "POST", body: JSON.stringify({ field_name: "payments.amount", new_spec: "DECIMAL(18,4)" }) }))}
              className="px-3 py-1.5 rounded bg-amber-600 text-slate-950 font-semibold"
            >
              Precision Change Impact
            </button>
          </div>
          {mapValidation && <div className="text-emerald-300">Coverage: {mapValidation.mapped_count}/{mapValidation.total_fields} ({mapValidation.coverage_pct}%) · Issues: {mapValidation.issues.length}</div>}
          {impactReport && <pre className="bg-slate-950 border border-amber-700 rounded p-2.5 font-mono text-[11px]">{JSON.stringify(impactReport, null, 2)}</pre>}
          <div className="space-y-1">
            {mappings.map((m) => (
              <div key={m.id} className="bg-slate-950 border border-slate-800 rounded px-3 py-2 flex justify-between font-mono text-[11px]">
                <span className="text-amber-300">{m.source_field}</span>
                <span className="text-slate-400">{m.operation}</span>
                <span className="text-emerald-300">{m.target_field}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AGENTS & PLUGINS (Selective Patch Acceptance) */}
      {tab === "agents" && (
        <div className="space-y-3 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-2">
            {["explain", "architecture", "database", "mapping", "cloud", "development", "review", "plugin_builder"].map((ag) => (
              <button key={ag} onClick={() => runAgent(ag)} className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 capitalize font-medium">
                Run {ag.replace("_", " ")} Agent
              </button>
            ))}
          </div>
          {(openProject.patches || []).map((pt: any) => (
            <div key={pt.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-indigo-300">{pt.agent_role} ({pt.model_name} · {pt.status})</span>
                <span className="text-slate-500 font-mono">base: {pt.base_revision_id.slice(0, 8)}</span>
              </div>
              <div className="text-slate-300">{pt.summary}</div>
              {(pt.ops || []).map((op: any) => (
                <div key={op.op_id} className="bg-slate-950 border border-slate-800 rounded p-2.5 flex items-center justify-between">
                  <span>{op.description}</span>
                  {op.status === "pending" ? (
                    <div className="flex gap-1.5">
                      <button onClick={() => decidePatchOp(pt.id, op.op_id, true)} className="px-2.5 py-1 rounded bg-emerald-600 text-slate-950 font-semibold">Accept</button>
                      <button onClick={() => decidePatchOp(pt.id, op.op_id, false)} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                    </div>
                  ) : (
                    <span className="uppercase text-[10px] text-slate-400">{op.status}</span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* TAB 6 & 7: BUILD & ACTIVITY */}
      {tab === "build" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-2">
          <div className="font-semibold text-sm">Build, Tests & Evidence</div>
          <div className="text-slate-400">Design changes never execute DDL or deploy infrastructure automatically. Use Visual Studio or CI/CD after TDRC approval.</div>
        </div>
      )}

      {tab === "activity" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs space-y-3">
          <div className="flex gap-2">
            <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add anchored comment or review task..." className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5" />
            <button
              onClick={async () => {
                if (!commentText.trim()) return;
                await apiFetch(`/projects/${openProject.project.id}/comments`, { method: "POST", body: JSON.stringify({ anchor_id: selectedOccId || "canvas", text: commentText }) });
                setCommentText("");
                openProjectById(openProject.project.id);
              }}
              className="px-3 py-1.5 rounded bg-indigo-600 font-medium"
            >
              Comment
            </button>
          </div>
          <div className="space-y-1.5">
            {revisions.map((r) => (
              <div key={r.id} className="bg-slate-950 border border-slate-800 rounded px-3 py-2 flex justify-between">
                <span>Rev #{r.revision_number}: <strong>{r.label}</strong> ({r.entity_count} entities, {r.mapping_count} mappings)</span>
                <span className="text-slate-500">{r.created_by_email}</span>
              </div>
            ))}
            {comments.map((c) => (
              <div key={c.id} className="bg-slate-950 border border-slate-800 rounded px-3 py-2 flex justify-between">
                <span><MessageSquare className="w-3 h-3 inline mr-1.5 text-indigo-400" />{c.text}</span>
                <span className="text-slate-500">{c.author}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
