"use client";

import React, { useEffect, useState } from "react";
import { Search, Sparkles, LogOut, Sun, Moon, Layers, Shield, ChevronDown, ChevronRight, Compass } from "lucide-react";
import { apiFetch, clearToken, getToken, setToken } from "@/lib/api";
import { NAV_GROUPS, NAV_ITEMS, NavGroup } from "@/lib/navigation";
import { CopilotPanel } from "@/components/CopilotPanel";
import { CommandPalette } from "@/components/CommandPalette";
import { EntityDetailModal } from "@/components/EntityDetailModal";
import {
  ArchitectureStudioView,
  BusinessLogicView,
  DatabaseIntelligenceView,
  ObservabilityView,
} from "@/components/InteractiveStudios";
import {
  AgentsAndObservabilityView,
  CommandCenterView,
  GenericModuleView,
  ProjectsView,
} from "@/components/OperationsViews";
import {
  ApisView,
  DevelopmentView,
  ServicesView,
  TestingRtmView,
} from "@/components/EngineeringModules";
import {
  DataLineageView,
  GovernanceView,
  IncidentsView,
  InfrastructureView,
  IntegrationsAndWorkflowView,
  KnowledgeView,
} from "@/components/EnterpriseModules";
import { VisualStudioWorkspace } from "@/components/VisualStudioWorkspace";
import { PluginsEcosystemView } from "@/components/PluginsEcosystemView";
import { IntegrationHubView } from "@/components/IntegrationHubView";
import { ModelStudioView } from "@/components/ModelStudioView";
import { ProjectWorkspaceView } from "@/components/ProjectWorkspaceView";
import { CustomDashboardView } from "@/components/CustomDashboardView";
import { AgentStudioWorkspace } from "@/components/AgentStudioWorkspace";
import { RealtimeSimLabView } from "@/components/RealtimeSimLabView";

export default function EngineeringOSPage() {
  const [user, setUser] = useState<any | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [email, setEmail] = useState("admin@engineeringos.dev");
  const [password, setPassword] = useState("EngineeringOS!2026");
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState("project-studio");
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [inspectTarget, setInspectTarget] = useState<{ id: string; label: string } | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [fdeOnly, setFdeOnly] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch("/auth/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("light", next === "light");
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(res.access_token);
      setUser(res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login failed");
    }
  }

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center text-xs text-slate-400">Initializing EngineeringOS...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-100">EngineeringOS</h1>
              <p className="text-[11px] text-slate-400">Unified Engineering Intelligence Platform</p>
            </div>
          </div>

          {loginError && <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-800 p-2.5 rounded">{loginError}</div>}

          <div className="space-y-2.5 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Enterprise Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>
          </div>

          <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white">
            Sign In to Workspace
          </button>

          <div className="text-[11px] text-slate-500 border-t border-slate-800 pt-3">
            Local Dev Demo Accounts: <code>admin@engineeringos.dev</code>, <code>manager@engineeringos.dev</code>, <code>viewer@engineeringos.dev</code>
          </div>
        </form>
      </div>
    );
  }

  const inspect = (id: string, label: string) => setInspectTarget({ id, label });

  function renderActiveModule() {
    switch (activeModule) {
      case "project-studio":
        return <ProjectWorkspaceView />;
      case "sim-lab":
        return <RealtimeSimLabView />;
      case "visual-studio":
        return <VisualStudioWorkspace />;
      case "command-center":
        return <CommandCenterView onInspectEntity={inspect} />;
      case "custom-dashboards":
        return <CustomDashboardView />;
      case "business":
        return <BusinessLogicView onInspectEntity={inspect} />;
      case "projects":
        return <ProjectsView />;
      case "architecture":
        return <ArchitectureStudioView onInspectEntity={inspect} />;
      case "services":
        return <ServicesView onInspectEntity={inspect} />;
      case "development":
        return <DevelopmentView onInspectEntity={inspect} />;
      case "agents":
        return <AgentsAndObservabilityView mode="agents" />;
      case "ai-observability":
        return <AgentsAndObservabilityView mode="ai-observability" />;
      case "apis":
        return <ApisView onInspectEntity={inspect} />;
      case "databases":
        return <DatabaseIntelligenceView onInspectEntity={inspect} />;
      case "lineage":
        return <DataLineageView />;
      case "infrastructure":
        return <InfrastructureView />;
      case "observability":
        return <ObservabilityView />;
      case "testing":
        return <TestingRtmView />;
      case "incidents":
        return <IncidentsView />;
      case "governance":
        return <GovernanceView />;
      case "knowledge":
        return <KnowledgeView />;
      case "integrations":
        return <IntegrationsAndWorkflowView />;
      case "connection-hub":
        return <IntegrationHubView />;
      case "plugins":
        return <PluginsEcosystemView />;
      case "model-studio":
        return <ModelStudioView />;
      case "agent-studio":
        return <AgentStudioWorkspace />;
      default:
        return <GenericModuleView moduleId={activeModule} onInspectEntity={inspect} theme={theme} onToggleTheme={toggleTheme} />;
    }
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <header className="h-12 border-b border-slate-800 bg-slate-900/95 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>EngineeringOS</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
            Acme Global FinTech
          </span>
        </div>

        <button
          onClick={() => setPaletteOpen(true)}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs text-slate-400 w-80 justify-between"
        >
          <span className="flex items-center gap-1.5"><Search className="w-3.5 h-3.5" /> Search Knowledge Graph...</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">⌘K</kbd>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCopilotOpen((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border ${
              copilotOpen ? "bg-indigo-600/20 border-indigo-500 text-indigo-300" : "bg-slate-950 border-slate-800 text-slate-300"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Copilot
          </button>
          <button onClick={toggleTheme} className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200">
            {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <div className="text-xs px-2.5 py-1 rounded bg-slate-950 border border-slate-800 flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-emerald-400" />
            <span>{user.full_name}</span>
            <span className="text-[10px] text-slate-500">({user.system_role})</span>
          </div>
          <button
            onClick={() => {
              clearToken();
              setUser(null);
            }}
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-rose-400"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <nav className="w-60 border-r border-slate-800 bg-slate-900/80 overflow-y-auto p-2.5 space-y-3 shrink-0">
          <div className="flex items-center justify-between px-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Workspace</span>
            <button
              onClick={() => setFdeOnly((v) => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-1 border ${
                fdeOnly ? "bg-indigo-600/20 border-indigo-500 text-indigo-300" : "bg-slate-950 border-slate-800 text-slate-400"
              }`}
              title="Toggle Forward Deployed Engineer (FDE) Essential Modules"
            >
              <Compass className="w-3 h-3" /> {fdeOnly ? "FDE Focus" : "All"}
            </button>
          </div>

          {NAV_GROUPS.map((grp: NavGroup) => {
            const items = NAV_ITEMS.filter((i) => i.group === grp && (!fdeOnly || i.fdeCore));
            if (items.length === 0) return null;
            const isCollapsed = Boolean(collapsedGroups[grp]);
            return (
              <div key={grp} className="space-y-0.5">
                <button
                  onClick={() => setCollapsedGroups((c) => ({ ...c, [grp]: !c[grp] }))}
                  className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
                >
                  <span>{grp}</span>
                  {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                {!isCollapsed &&
                  items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setActiveModule(item.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 transition ${
                        activeModule === item.id
                          ? "bg-indigo-600 text-white font-medium shadow-sm"
                          : "text-slate-300 hover:bg-slate-800/80"
                      }`}
                    >
                      <span className={`font-mono text-[9.5px] px-1 py-0.5 rounded ${activeModule === item.id ? "bg-indigo-500 text-white" : "bg-slate-950 text-slate-500"}`}>
                        {item.code}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  ))}
              </div>
            );
          })}
        </nav>

        <main className="flex-1 overflow-y-auto p-5">{renderActiveModule()}</main>

        <CopilotPanel open={copilotOpen} onClose={() => setCopilotOpen(false)} onInspectEntity={inspect} />
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveModule}
        onInspectEntity={inspect}
      />
      <EntityDetailModal
        entityId={inspectTarget?.id || null}
        label={inspectTarget?.label || ""}
        onClose={() => setInspectTarget(null)}
      />
    </div>
  );
}
