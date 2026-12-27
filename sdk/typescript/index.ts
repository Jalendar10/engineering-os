export interface PluginPermission {
  scope:
    | "project.read"
    | "project.write"
    | "repository.read"
    | "database.metadata.read"
    | "infrastructure.read"
    | "infrastructure.plan"
    | "agent.execute"
    | "model.invoke"
    | "canvas.extend"
    | "telemetry.read"
    | "graph.write.scoped"
    | "network.access";
  reason: string;
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  license: string;
  plugin_type: string;
  runtime: "sandboxed_ui" | "isolated_python" | "docker" | "wasm" | "http" | "grpc" | "mcp";
  entrypoint: string;
  permissions: PluginPermission[];
  contributions: string[];
}

export interface PluginContext {
  pluginId: string;
  tenantId: string;
  grantedPermissions: string[];
  emitEvent: (event: string, payload: Record<string, unknown>) => Promise<void>;
}

export function definePlugin(manifest: PluginManifest) {
  return {
    manifest,
    validate(): boolean {
      return Boolean(manifest.id && manifest.version && manifest.entrypoint);
    },
  };
}
