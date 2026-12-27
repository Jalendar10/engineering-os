export interface NavItem {
  id: string;
  label: string;
  code: string;
  category: "Core" | "Engineering" | "AI & Data" | "Operations" | "Enterprise";
}

export const NAV_ITEMS: NavItem[] = [
  { id: "visual-studio", code: "00", label: "Visual Studio", category: "Core" },
  { id: "command-center", code: "01", label: "Command Center", category: "Core" },
  { id: "business", code: "02", label: "Business", category: "Core" },
  { id: "projects", code: "03", label: "Projects", category: "Core" },
  { id: "architecture", code: "04", label: "Architecture", category: "Engineering" },
  { id: "services", code: "05", label: "Services", category: "Engineering" },
  { id: "development", code: "06", label: "Development", category: "Engineering" },
  { id: "agents", code: "07", label: "AI Agents", category: "AI & Data" },
  { id: "ai-observability", code: "08", label: "AI Observability", category: "AI & Data" },
  { id: "apis", code: "09", label: "APIs", category: "Engineering" },
  { id: "databases", code: "10", label: "Databases", category: "AI & Data" },
  { id: "lineage", code: "11", label: "Data Lineage", category: "AI & Data" },
  { id: "infrastructure", code: "12", label: "Infrastructure", category: "Operations" },
  { id: "observability", code: "13", label: "Observability", category: "Operations" },
  { id: "testing", code: "14", label: "Testing", category: "Engineering" },
  { id: "deployments", code: "15", label: "Deployments", category: "Operations" },
  { id: "incidents", code: "16", label: "Incidents", category: "Operations" },
  { id: "people", code: "17", label: "People", category: "Enterprise" },
  { id: "governance", code: "18", label: "Governance", category: "Enterprise" },
  { id: "finops", code: "19", label: "FinOps", category: "Enterprise" },
  { id: "knowledge", code: "20", label: "Knowledge", category: "Enterprise" },
  { id: "integrations", code: "21", label: "Integrations", category: "Enterprise" },
  { id: "connection-hub", code: "22", label: "Connection Hub", category: "Enterprise" },
  { id: "plugins", code: "23", label: "Plugins & SDK", category: "Enterprise" },
  { id: "model-studio", code: "24", label: "Model Studio", category: "AI & Data" },
  { id: "settings", code: "25", label: "Settings", category: "Enterprise" },
];
