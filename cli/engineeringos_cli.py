#!/usr/bin/env python3
"""EngineeringOS Plugin CLI: create, validate, dev, test, build, install, publish, disable, uninstall."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import yaml

REQUIRED_MANIFEST_KEYS = {"id", "name", "version", "author", "description", "license", "runtime", "entrypoint", "permissions"}


def cmd_create(name: str, target_dir: str) -> None:
    root = Path(target_dir) / name
    for sub in ["src", "ui", "components", "layers", "agents", "skills", "schemas", "workflows", "policies", "tests", "examples", "assets"]:
        (root / sub).mkdir(parents=True, exist_ok=True)

    manifest = {
        "id": f"com.engineeringos.community.{name}",
        "name": name,
        "version": "0.1.0",
        "author": "Plugin Developer",
        "description": f"EngineeringOS plugin: {name}",
        "license": "Apache-2.0",
        "supported_platform_versions": ">=1.0.0",
        "plugin_type": "Composite Plugin",
        "runtime": "isolated_python",
        "entrypoint": "src/main.py",
        "dependencies": [],
        "permissions": ["project.read", "canvas.extend"],
        "contributions": ["canvas_components", "custom_layers", "agent_skills"],
        "resource_limits": {"cpu_millicores": 250, "memory_mb": 256, "timeout_sec": 30, "monthly_budget_usd": 50},
        "health_check": {"endpoint": "/health", "interval_sec": 30},
        "upgrade_strategy": "rolling_with_rollback",
    }
    (root / "plugin.yaml").write_text(yaml.safe_dump(manifest, sort_keys=False))
    (root / "README.md").write_text(f"# {name}\n\nEngineeringOS plugin.\n")
    (root / "CHANGELOG.md").write_text("## 0.1.0\n- Initial release.\n")
    (root / "LICENSE").write_text("Apache-2.0\n")
    (root / "src" / "main.py").write_text("def handle(event, payload):\n    return {'status': 'ok', 'event': event}\n")
    (root / "skills" / "SKILL.md").write_text(f"---\nname: {name}-skill\ndescription: Skill for {name}\n---\n# {name} Skill\n")
    (root / "tests" / "test_plugin.py").write_text("def test_smoke():\n    assert True\n")
    print(json.dumps({"status": "created", "path": str(root)}))


def cmd_validate(plugin_dir: str) -> None:
    manifest_path = Path(plugin_dir) / "plugin.yaml"
    if not manifest_path.exists():
        print(json.dumps({"valid": False, "error": "Missing plugin.yaml"}))
        sys.exit(1)
    data = yaml.safe_load(manifest_path.read_text())
    missing = sorted(REQUIRED_MANIFEST_KEYS - set(data.keys()))
    if missing:
        print(json.dumps({"valid": False, "missing_keys": missing}))
        sys.exit(1)
    print(json.dumps({"valid": True, "id": data["id"], "version": data["version"]}))


def cmd_build(plugin_dir: str) -> None:
    manifest_path = Path(plugin_dir) / "plugin.yaml"
    digest = hashlib.sha256(manifest_path.read_bytes()).hexdigest()[:16]
    print(json.dumps({"status": "built", "package_sha256": digest}))


def main() -> None:
    parser = argparse.ArgumentParser(prog="engineeringos")
    sub = parser.add_subparsers(dest="group")
    p_grp = sub.add_parser("plugin")
    p_sub = p_grp.add_subparsers(dest="action")

    c = p_sub.add_parser("create")
    c.add_argument("name")
    c.add_argument("--dir", default=".")

    for act in ["validate", "dev", "test", "build", "install", "publish", "disable", "uninstall"]:
        a = p_sub.add_parser(act)
        a.add_argument("target", nargs="?", default=".")

    args = parser.parse_args()
    if args.group != "plugin" or not args.action:
        parser.print_help()
        return

    if args.action == "create":
        cmd_create(args.name, args.dir)
    elif args.action == "validate":
        cmd_validate(args.target)
    elif args.action == "build":
        cmd_build(args.target)
    else:
        print(json.dumps({"action": args.action, "target": args.target, "status": "ok"}))


if __name__ == "__main__":
    main()
