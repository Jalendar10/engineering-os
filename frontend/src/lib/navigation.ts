export type NavGroup = "Build" | "Observe" | "Connect" | "Evaluate" | "Operate";

export interface NavItem {
  id: string;
  label: string;
  code: string;
  group: NavGroup;
  fdeCore?: boolean;
}

export const NAV_GROUPS: NavGroup[] = ["Build", "Observe", "Connect", "Evaluate", "Operate"];

export const NAV_ITEMS: NavItem[] = [
  // Build & Design (LangGraph Studio style)
  { id: "project-studio", code: "PW", label: "Project Workspace", group: "Build", fdeCore: true },
  { id: "sim-lab", code: "SL", label: "Live Sim Lab", group: "Build", fdeCore: true },
  { id: "agent-studio", code: "AS", label: "Agent Studio", group: "Build", fdeCore: true },
  { id: "visual-studio", code: "VS", label: "Visual Studio", group: "Build", fdeCore: true },
  { id: "architecture", code: "AR", label: "System Architecture", group: "Build" },
  { id: "model-studio", code: "MS", label: "Model Studio", group: "Build", fdeCore: true },
  { id: "custom-dashboards", code: "CD", label: "Custom Dashboards", group: "Build", fdeCore: true },

  // Observe (LangSmith Tracing & Latency ms)
  { id: "ai-observability", code: "AT", label: "LLM Traces & Latency", group: "Observe", fdeCore: true },
  { id: "observability", code: "DT", label: "Distributed Traces", group: "Observe", fdeCore: true },
  { id: "incidents", code: "IN", label: "Incidents", group: "Observe" },

  // Connect (All DBs, Apps, MCP & Plugins)
  { id: "connection-hub", code: "CH", label: "Connection Hub", group: "Connect", fdeCore: true },
  { id: "databases", code: "DB", label: "Database Studio", group: "Connect", fdeCore: true },
  { id: "lineage", code: "DL", label: "Data Lineage", group: "Connect" },
  { id: "plugins", code: "PL", label: "Plugins & SDK", group: "Connect", fdeCore: true },
  { id: "apis", code: "AP", label: "API Catalog", group: "Connect" },
  { id: "integrations", code: "AW", label: "Discovery & Auto-Flow", group: "Connect" },

  // Evaluate & Govern
  { id: "testing", code: "TE", label: "Testing & RTM", group: "Evaluate" },
  { id: "governance", code: "GV", label: "Governance & Audit", group: "Evaluate" },
  { id: "business", code: "BL", label: "Business Rules", group: "Evaluate" },

  // Operate & Manage
  { id: "command-center", code: "CC", label: "Command Center", group: "Operate", fdeCore: true },
  { id: "services", code: "SV", label: "Services", group: "Operate" },
  { id: "development", code: "DV", label: "Source & Repos", group: "Operate" },
  { id: "deployments", code: "DP", label: "Deployments (DORA)", group: "Operate" },
  { id: "infrastructure", code: "IF", label: "Infrastructure", group: "Operate" },
  { id: "finops", code: "FN", label: "FinOps & Cost", group: "Operate" },
  { id: "projects", code: "PM", label: "Projects & Sprints", group: "Operate" },
  { id: "people", code: "PE", label: "People & Teams", group: "Operate" },
  { id: "knowledge", code: "KN", label: "Knowledge & Docs", group: "Operate" },
  { id: "agents", code: "AF", label: "Agent Fleet", group: "Operate" },
  { id: "settings", code: "ST", label: "Settings", group: "Operate" },
];
