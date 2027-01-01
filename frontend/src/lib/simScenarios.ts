export type ScenarioCategory = "Agentic AI" | "GenAI" | "AI apps" | "Machine learning" | "Custom";

export interface SimNode {
  id: string;
  label: string;
  sublabel: string;
  group: "Front door" | "AI models" | "Data" | "Operations";
  x: number;
  y: number;
  baseCostUsd: number;
  costPerLoadUsd: number;
  capacityMultiplier: number;
  metricLabel: string;
  remediationLabel?: string;
  remediationNewCap?: number;
  remediationNewSub?: string;
  remediationExtraCost?: number;
}

export interface SimEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

export interface SimScenario {
  id: string;
  title: string;
  category: ScenarioCategory;
  description: string;
  baseUsersPerDay: number;
  nodes: SimNode[];
  edges: SimEdge[];
}

export const SIM_SCENARIOS: SimScenario[] = [
  {
    id: "lecture-notes",
    title: "Lecture Notes AI (RAG & Summary)",
    category: "GenAI",
    description: "Students upload lecture PDFs/audio, chunk & embed into a vector store, and query summaries.",
    baseUsersPerDay: 8000,
    nodes: [
      { id: "users", label: "Students", sublabel: "Web & Tablet", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 50, metricLabel: "Uploads/sec" },
      { id: "gw", label: "API Gateway", sublabel: "Auth & Rate Limit", group: "Front door", x: 215, y: 145, baseCostUsd: 95, costPerLoadUsd: 28, capacityMultiplier: 25, metricLabel: "Req/sec" },
      { id: "api", label: "Notes App", sublabel: "ECS Fargate (4 vCPU)", group: "Operations", x: 410, y: 145, baseCostUsd: 260, costPerLoadUsd: 75, capacityMultiplier: 5, metricLabel: "vCPU running", remediationLabel: "Scale Notes App to 16 vCPU", remediationNewCap: 18, remediationNewSub: "ECS Fargate (16 vCPU)", remediationExtraCost: 240 },
      { id: "s3", label: "Lecture Files", sublabel: "S3 + Whisper Queue", group: "Data", x: 410, y: 260, baseCostUsd: 65, costPerLoadUsd: 22, capacityMultiplier: 20, metricLabel: "MB/sec" },
      { id: "vec", label: "Vector Index", sublabel: "pgvector HNSW", group: "Data", x: 635, y: 245, baseCostUsd: 220, costPerLoadUsd: 60, capacityMultiplier: 6, metricLabel: "Queries/sec", remediationLabel: "Add Read Replica + HNSW Cache", remediationNewCap: 18, remediationNewSub: "pgvector + Redis Cache", remediationExtraCost: 190 },
      { id: "embed", label: "Embedding Model", sublabel: "text-embedding-3-small", group: "AI models", x: 635, y: 45, baseCostUsd: 110, costPerLoadUsd: 55, capacityMultiplier: 14, metricLabel: "Chunks/sec" },
      { id: "llm", label: "Summary LLM", sublabel: "Gemini 2.5 Flash", group: "AI models", x: 860, y: 115, baseCostUsd: 540, costPerLoadUsd: 490, capacityMultiplier: 3, metricLabel: "Tokens/day", remediationLabel: "Add Multi-Region LLM Fallback", remediationNewCap: 18, remediationNewSub: "Multi-Region Flash + Haiku", remediationExtraCost: 140 },
    ],
    edges: [
      { id: "e1", source: "users", target: "gw", label: "PDF / Prompt" },
      { id: "e2", source: "gw", target: "api", label: "Route" },
      { id: "e3", source: "api", target: "s3", label: "Store File" },
      { id: "e4", source: "api", target: "embed", label: "Chunk Text" },
      { id: "e5", source: "embed", target: "vec", label: "Upsert Vec" },
      { id: "e6", source: "api", target: "vec", label: "Top-K Search" },
      { id: "e7", source: "vec", target: "llm", label: "Context" },
    ],
  },
  {
    id: "payment-fraud",
    title: "Payment & AI Fraud Gateway",
    category: "Agentic AI",
    description: "Real-time payment authorization with AI fraud scoring, guardrails, and PostgreSQL ledger.",
    baseUsersPerDay: 6000,
    nodes: [
      { id: "users", label: "Users", sublabel: "Web & Mobile", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 50, metricLabel: "Requests/sec" },
      { id: "auth", label: "Sign-in & Gateway", sublabel: "Kong / Cognito", group: "Front door", x: 215, y: 145, baseCostUsd: 180, costPerLoadUsd: 42, capacityMultiplier: 25, metricLabel: "Auth req/s" },
      { id: "app", label: "Payment & AI App", sublabel: "ECS Fargate (6 vCPU)", group: "Operations", x: 420, y: 145, baseCostUsd: 420, costPerLoadUsd: 95, capacityMultiplier: 6, metricLabel: "vCPU running", remediationLabel: "Scale ECS to 16 vCPU", remediationNewCap: 16, remediationNewSub: "ECS Fargate (16 vCPU Autoscale)", remediationExtraCost: 320 },
      { id: "guard", label: "Guardrails", sublabel: "PII & Token Policy", group: "AI models", x: 645, y: 45, baseCostUsd: 240, costPerLoadUsd: 180, capacityMultiplier: 20, metricLabel: "Text units/s" },
      { id: "llm", label: "LLM Router", sublabel: "Bedrock / Gemini", group: "AI models", x: 865, y: 45, baseCostUsd: 820, costPerLoadUsd: 780, capacityMultiplier: 3, metricLabel: "Tokens/day", remediationLabel: "Add Fallback LLM Route", remediationNewCap: 18, remediationNewSub: "Multi-Region + Claude/Gemini Fallback", remediationExtraCost: 180 },
      { id: "db", label: "Ledger & Vectors", sublabel: "PostgreSQL + pgvector", group: "Data", x: 645, y: 245, baseCostUsd: 340, costPerLoadUsd: 85, capacityMultiplier: 5, metricLabel: "DB Pool %", remediationLabel: "Enable PgBouncer & Read Replica", remediationNewCap: 18, remediationNewSub: "PgBouncer + Read Replica", remediationExtraCost: 260 },
      { id: "obs", label: "Observability", sublabel: "OTel + LangSmith", group: "Operations", x: 865, y: 245, baseCostUsd: 140, costPerLoadUsd: 28, capacityMultiplier: 30, metricLabel: "Spans/sec" },
    ],
    edges: [
      { id: "e1", source: "users", target: "auth", label: "HTTPS" },
      { id: "e2", source: "auth", target: "app", label: "JWT + Route" },
      { id: "e3", source: "app", target: "guard", label: "Check Prompt" },
      { id: "e4", source: "guard", target: "llm", label: "Invoke LLM" },
      { id: "e5", source: "app", target: "db", label: "SQL + Vector" },
      { id: "e6", source: "app", target: "obs", label: "OTLP Traces" },
    ],
  },
  {
    id: "leave-assistant",
    title: "HR Leave Assistant",
    category: "AI apps",
    description: "Employee leave policy chatbot with Bedrock Guardrails, LiteLLM gateway, and DynamoDB.",
    baseUsersPerDay: 6000,
    nodes: [
      { id: "users", label: "Employees", sublabel: "Slack / Web", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 40, metricLabel: "Chats/sec" },
      { id: "cognito", label: "Sign-in", sublabel: "Amazon Cognito", group: "Front door", x: 220, y: 145, baseCostUsd: 220, costPerLoadUsd: 140, capacityMultiplier: 22, metricLabel: "Tokens/s" },
      { id: "hr", label: "HR Assistant", sublabel: "ECS Fargate (6 vCPU)", group: "Operations", x: 425, y: 145, baseCostUsd: 42, costPerLoadUsd: 12, capacityMultiplier: 6, metricLabel: "vCPU running", remediationLabel: "Ask AWS for 12 vCPU", remediationNewCap: 16, remediationNewSub: "ECS Fargate (12 vCPU)", remediationExtraCost: 110 },
      { id: "guard", label: "Guardrails", sublabel: "Bedrock Guardrails", group: "AI models", x: 645, y: 45, baseCostUsd: 324, costPerLoadUsd: 280, capacityMultiplier: 20, metricLabel: "Text units/s" },
      { id: "llm", label: "Claude on Bedrock", sublabel: "700M tok/day limit", group: "AI models", x: 865, y: 45, baseCostUsd: 821, costPerLoadUsd: 790, capacityMultiplier: 2, metricLabel: "Tokens/day", remediationLabel: "Use Multi-Route Claude API", remediationNewCap: 18, remediationNewSub: "Bedrock + Claude API", remediationExtraCost: 210 },
      { id: "ddb", label: "Leave Records", sublabel: "DynamoDB", group: "Data", x: 645, y: 245, baseCostUsd: 45, costPerLoadUsd: 18, capacityMultiplier: 25, metricLabel: "RCU/WCU" },
    ],
    edges: [
      { id: "e1", source: "users", target: "cognito", label: "Message" },
      { id: "e2", source: "cognito", target: "hr", label: "Auth" },
      { id: "e3", source: "hr", target: "guard", label: "Check Policy" },
      { id: "e4", source: "guard", target: "llm", label: "Ask LLM" },
      { id: "e5", source: "hr", target: "ddb", label: "Read / Update" },
    ],
  },
  {
    id: "code-reviewer",
    title: "Multi-Agent PR Code Reviewer",
    category: "Agentic AI",
    description: "GitHub webhook triggers AST analyzer, security scanner, and LLM review supervisor.",
    baseUsersPerDay: 2500,
    nodes: [
      { id: "gh", label: "GitHub PRs", sublabel: "Webhook Trigger", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 40, metricLabel: "PRs/min" },
      { id: "sqs", label: "PR Queue", sublabel: "AWS SQS + DLQ", group: "Operations", x: 230, y: 145, baseCostUsd: 25, costPerLoadUsd: 10, capacityMultiplier: 30, metricLabel: "Msgs/sec" },
      { id: "ast", label: "AST & Security", sublabel: "Isolated Sandbox", group: "Operations", x: 450, y: 145, baseCostUsd: 190, costPerLoadUsd: 55, capacityMultiplier: 5, metricLabel: "Sandboxes", remediationLabel: "Enable Warm Pool (20 Workers)", remediationNewCap: 18, remediationNewSub: "Warm Sandbox Pool", remediationExtraCost: 160 },
      { id: "sup", label: "Supervisor Agent", sublabel: "LangGraph Router", group: "AI models", x: 675, y: 60, baseCostUsd: 480, costPerLoadUsd: 390, capacityMultiplier: 4, metricLabel: "Tokens/min", remediationLabel: "Route Simple PRs to Flash/Haiku", remediationNewCap: 16, remediationNewSub: "Tiered Model Router", remediationExtraCost: 90 },
      { id: "cache", label: "Repo Cache", sublabel: "Redis Cluster", group: "Data", x: 675, y: 235, baseCostUsd: 95, costPerLoadUsd: 20, capacityMultiplier: 25, metricLabel: "Cache Hit %" },
    ],
    edges: [
      { id: "e1", source: "gh", target: "sqs", label: "PR Event" },
      { id: "e2", source: "sqs", target: "ast", label: "Dispatch" },
      { id: "e3", source: "ast", target: "sup", label: "AST Diff" },
      { id: "e4", source: "ast", target: "cache", label: "Repo Tree" },
    ],
  },
  {
    id: "sql-analytics",
    title: "Text-to-SQL Analytics Agent",
    category: "AI apps",
    description: "Natural language BI queries compiled to read-only Snowflake/PostgreSQL SQL with schema guardrails.",
    baseUsersPerDay: 4000,
    nodes: [
      { id: "users", label: "Analysts", sublabel: "BI Portal", group: "Front door", x: 30, y: 145, baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 40, metricLabel: "Queries/min" },
      { id: "agent", label: "SQL Planner", sublabel: "Schema + Prompt", group: "AI models", x: 250, y: 145, baseCostUsd: 320, costPerLoadUsd: 260, capacityMultiplier: 4, metricLabel: "LLM calls/s", remediationLabel: "Enable Semantic SQL Cache", remediationNewCap: 16, remediationNewSub: "Planner + Redis SQL Cache", remediationExtraCost: 120 },
      { id: "guard", label: "SQL Validator", sublabel: "Read-Only AST Check", group: "Operations", x: 480, y: 145, baseCostUsd: 60, costPerLoadUsd: 15, capacityMultiplier: 30, metricLabel: "Checks/sec" },
      { id: "wh", label: "Snowflake WH", sublabel: "Read-Only Replica", group: "Data", x: 715, y: 145, baseCostUsd: 680, costPerLoadUsd: 210, capacityMultiplier: 5, metricLabel: "Warehouse Load", remediationLabel: "Enable Multi-Cluster Auto-Scale", remediationNewCap: 18, remediationNewSub: "Snowflake Multi-Cluster", remediationExtraCost: 340 },
    ],
    edges: [
      { id: "e1", source: "users", target: "agent", label: "NL Question" },
      { id: "e2", source: "agent", target: "guard", label: "Draft SQL" },
      { id: "e3", source: "guard", target: "wh", label: "Safe SELECT" },
    ],
  },
  {
    id: "ml-feature-inference",
    title: "Real-Time ML Feature & Scoring",
    category: "Machine learning",
    description: "Kafka streaming features into Redis online store and vLLM/Triton GPU inference.",
    baseUsersPerDay: 15000,
    nodes: [
      { id: "events", label: "Kafka Stream", sublabel: "Click & Tx Events", group: "Front door", x: 30, y: 145, baseCostUsd: 180, costPerLoadUsd: 40, capacityMultiplier: 25, metricLabel: "Events/sec" },
      { id: "flink", label: "Flink Aggregator", sublabel: "Rolling Windows", group: "Operations", x: 245, y: 145, baseCostUsd: 310, costPerLoadUsd: 80, capacityMultiplier: 7, metricLabel: "CPU %", remediationLabel: "Scale Flink TaskManagers", remediationNewCap: 20, remediationNewSub: "Flink Autoscale (16 slots)", remediationExtraCost: 220 },
      { id: "redis", label: "Online Feature Store", sublabel: "Redis Cluster", group: "Data", x: 475, y: 240, baseCostUsd: 210, costPerLoadUsd: 45, capacityMultiplier: 18, metricLabel: "Ops/sec" },
      { id: "triton", label: "GPU Inference", sublabel: "Triton / vLLM (1x L4)", group: "AI models", x: 475, y: 55, baseCostUsd: 740, costPerLoadUsd: 420, capacityMultiplier: 4, metricLabel: "GPU Util %", remediationLabel: "Add 2nd L4 GPU Replica", remediationNewCap: 14, remediationNewSub: "Triton (3x L4 GPU)", remediationExtraCost: 650 },
    ],
    edges: [
      { id: "e1", source: "events", target: "flink", label: "Stream" },
      { id: "e2", source: "flink", target: "redis", label: "Write Features" },
      { id: "e3", source: "flink", target: "triton", label: "Score Batch" },
    ],
  },
];

export const PALETTE_TEMPLATES: Array<Omit<SimNode, "id" | "x" | "y">> = [
  { label: "Users / Client", sublabel: "Web / Mobile", group: "Front door", baseCostUsd: 0, costPerLoadUsd: 0, capacityMultiplier: 50, metricLabel: "Req/sec" },
  { label: "API Gateway", sublabel: "Auth & Rate Limit", group: "Front door", baseCostUsd: 120, costPerLoadUsd: 30, capacityMultiplier: 25, metricLabel: "Req/sec" },
  { label: "App Service (ECS)", sublabel: "4 vCPU Container", group: "Operations", baseCostUsd: 280, costPerLoadUsd: 75, capacityMultiplier: 6, metricLabel: "vCPU %", remediationLabel: "Autoscale Compute", remediationNewCap: 18, remediationNewSub: "16 vCPU Autoscale", remediationExtraCost: 240 },
  { label: "Queue / Worker", sublabel: "SQS / Kafka", group: "Operations", baseCostUsd: 45, costPerLoadUsd: 15, capacityMultiplier: 25, metricLabel: "Msgs/sec" },
  { label: "LLM Router", sublabel: "Gemini / Claude", group: "AI models", baseCostUsd: 620, costPerLoadUsd: 540, capacityMultiplier: 3, metricLabel: "Tokens/day", remediationLabel: "Add Fallback LLM", remediationNewCap: 18, remediationNewSub: "Multi-Provider LLM", remediationExtraCost: 160 },
  { label: "Guardrails", sublabel: "PII & Safety", group: "AI models", baseCostUsd: 180, costPerLoadUsd: 110, capacityMultiplier: 20, metricLabel: "Checks/s" },
  { label: "Vector DB", sublabel: "pgvector / Qdrant", group: "Data", baseCostUsd: 210, costPerLoadUsd: 55, capacityMultiplier: 7, metricLabel: "Vec QPS", remediationLabel: "Add Vector Replica", remediationNewCap: 18, remediationNewSub: "Vector Cluster", remediationExtraCost: 180 },
  { label: "SQL Database", sublabel: "PostgreSQL RDS", group: "Data", baseCostUsd: 320, costPerLoadUsd: 80, capacityMultiplier: 5, metricLabel: "DB Pool %", remediationLabel: "Enable PgBouncer", remediationNewCap: 18, remediationNewSub: "PgBouncer + Replica", remediationExtraCost: 220 },
  { label: "Cache (Redis)", sublabel: "In-Memory Store", group: "Data", baseCostUsd: 95, costPerLoadUsd: 20, capacityMultiplier: 25, metricLabel: "Ops/sec" },
  { label: "Observability", sublabel: "OTel + LangSmith", group: "Operations", baseCostUsd: 120, costPerLoadUsd: 25, capacityMultiplier: 30, metricLabel: "Spans/sec" },
];
