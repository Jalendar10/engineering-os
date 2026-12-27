# EngineeringOS — Known Limitations

1. **Local Development Store**: By default, local development uses SQLite (`engineering_os.db`) for zero-config startup. High-volume production deployments should set `DATABASE_URL` to PostgreSQL (included in `docker-compose.yml`).
2. **External Integrations**: Built-in connectors (GitHub, Cloud, Kubernetes, Databases, OTLP) include safe read-only discovery adapters and local repository/OpenAPI scanning. Live external cloud/SaaS APIs require valid read-only credentials configured via environment variables.
3. **AI Copilot & Agent Execution**: When external LLM provider API keys (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) are not configured, the Agent Orchestrator and Enterprise AI Copilot operate deterministically over the live Knowledge Graph, SQL database, and telemetry tables, clearly labeling outputs with evidence links and `data_origin`.
4. **Desktop Packaging**: The web application is responsive and desktop-ready; Tauri desktop wrapper configuration is documented in `deploy/README.md` for macOS/Windows builds.
