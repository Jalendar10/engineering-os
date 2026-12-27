# EngineeringOS — Plugin SDK & Extensibility Architecture

## 1. Core Platform Boundary
The **Trusted Core** owns:
- Identity, Authentication, Authorization (RBAC/ABAC), Tenant Isolation
- Plugin Lifecycle, Capability Permissions, Runtime Quotas & Emergency Disable
- Shared Canonical Entity Model & Unified Engineering Knowledge Graph
- Multilayer Canvas Engine, Typed Event Bus, Workflow Execution, Audit Logging, Telemetry

Optional domain capabilities are delivered as **Plugins** across 20 plugin types and 37 extension points. Disabling or uninstalling any optional plugin never breaks the core platform.

## 2. Standard Plugin Structure
```
my-plugin/
├── plugin.yaml
├── README.md
├── CHANGELOG.md
├── LICENSE
├── src/
├── ui/
├── components/
├── layers/
├── agents/
├── skills/SKILL.md
├── schemas/
├── workflows/
├── policies/
├── tests/
├── examples/
└── assets/
```

## 3. Official SDKs & CLI
- **SDKs**: TypeScript (`sdk/typescript/index.ts`), Python (`sdk/python/engineeringos_sdk.py`), Go, Rust, plus HTTP, gRPC, Docker, WebAssembly, and MCP interfaces.
- **CLI**: `python3 cli/engineeringos_cli.py plugin <create|validate|dev|test|build|install|publish|disable|uninstall>`

## 4. Capability-Based Permissions
Every plugin declares least-privilege permissions in `plugin.yaml`:
`project.read`, `project.write`, `repository.read`, `database.metadata.read`, `infrastructure.read`, `infrastructure.plan`, `agent.execute`, `model.invoke`, `canvas.extend`, `telemetry.read`, `graph.write.scoped`, `network.access`.
