export interface NavItem {
  id: string;
  label: string;
  code: string;
  category: "Core" | "Engineering" | "AI & Data" | "Operations" | "Enterprise";
}

export const NAV_ITEMS: NavItem[] = [
  { id: "project-studio", code: "00", label: "Project Workspace", category: "Core" },
  { id: "visual-studio", code: "01", label: "Visual Studio", category: "Core" },
  { id: "command-center", code: "02", label: "Command Center", category: "Core" },
  { id: "custom-dashboards", code: "03", label: "Custom Dashboards", category: "Core" },
  { id: "business", code: "04", label: "Business", category: "Core" },
  { id: "projects", code: "05", label: "Projects", category: "Core" },
  { id: "architecture", code: "06", label: "Architecture", category: "Engineering" },
  { id: "services", code: "07", label: "Services", category: "Engineering" },
  { id: "development", code: "08", label: "Development", category: "Engineering" },
  { id: "agents", code: "09", label: "AI Agents", category: "AI & Data" },
  { id: "ai-observability", code: "10", label: "AI Observability", category: "AI & Data" },
  { id: "apis", code: "11", label: "APIs", category: "Engineering" },
  { id: "databases", code: "12", label: "Databases", category: "AI & Data" },
  { id: "lineage", code: "13", label: "Data Lineage", category: "AI & Data" },
  { id: "infrastructure", code: "14", label: "Infrastructure", category: "Operations" },
  { id: "observability", code: "15", label: "Observability", category: "Operations" },
  { id: "testing", code: "16", label: "Testing", category: "Engineering" },
  { id: "deployments", code: "17", label: "Deployments", category: "Operations" },
  { id: "incidents", code: "18", label: "Incidents", category: "Operations" },
  { id: "people", code: "19", label: "People", category: "Enterprise" },
  { id: "governance", code: "20", label: "Governance", category: "Enterprise" },
  { id: "finops", code: "21", label: "FinOps", category: "Enterprise" },
  { id: "knowledge", code: "22", label: "Knowledge", category: "Enterprise" },
  { id: "integrations", code: "23", label: "Integrations", category: "Enterprise" },
  { id: "connection-hub", code: "24", label: "Connection Hub", category: "Enterprise" },
  { id: "plugins", code: "25", label: "Plugins & SDK", category: "Enterprise" },
  { id: "model-studio", code: "26", label: "Model Studio", category: "AI & Data" },
  { id: "agent-studio", code: "27", label: "Agent Studio", category: "AI & Data" },
  { id: "settings", code: "28", label: "Settings", category: "Enterprise" },
];
