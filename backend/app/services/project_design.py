from datetime import datetime, timezone
from typing import Any
import uuid
import xml.etree.ElementTree as ET

DEFAULT_PROJECT_LAYERS = [
    {"id": "system", "name": "System", "visible": True, "locked": False, "order": 1, "kind": "default"},
    {"id": "database", "name": "Database", "visible": True, "locked": False, "order": 2, "kind": "default"},
    {"id": "data_flow", "name": "Data flow", "visible": True, "locked": False, "order": 3, "kind": "default"},
    {"id": "code_agents", "name": "Code and agents", "visible": True, "locked": False, "order": 4, "kind": "default"},
    {"id": "infrastructure", "name": "Infrastructure (Overlay)", "visible": False, "locked": False, "order": 5, "kind": "overlay"},
    {"id": "identity", "name": "Identity (Overlay)", "visible": False, "locked": False, "order": 6, "kind": "overlay"},
    {"id": "owners", "name": "Owners (Overlay)", "visible": False, "locked": False, "order": 7, "kind": "overlay"},
    {"id": "tests", "name": "Tests (Overlay)", "visible": False, "locked": False, "order": 8, "kind": "overlay"},
    {"id": "performance", "name": "Performance (Overlay)", "visible": False, "locked": False, "order": 9, "kind": "overlay"},
    {"id": "costs", "name": "Costs (Overlay)", "visible": False, "locked": False, "order": 10, "kind": "overlay"},
    {"id": "incidents", "name": "Incidents (Overlay)", "visible": False, "locked": False, "order": 11, "kind": "overlay"},
]

SHAPE_LIBRARIES: dict[str, dict[str, Any]] = {
    "neutral": {
        "name": "Provider-Neutral (Core)",
        "plugin_id": "core.neutral",
        "shapes": ["User", "Web App", "API", "Service", "Queue", "Database", "Cache", "External SaaS", "Annotation"],
    },
    "aws": {
        "name": "AWS",
        "plugin_id": "com.engineeringos.official.aws-terraform",
        "shapes": ["Region", "VPC", "Subnet", "Gateway", "ALB", "ECS", "Lambda", "SQS", "EventBridge", "RDS", "DynamoDB", "S3"],
    },
    "azure": {
        "name": "Azure",
        "plugin_id": "pack.azure",
        "shapes": ["Subscription", "Resource Group", "VNet", "Subnet", "API Management", "Container Apps", "Functions", "Service Bus", "Azure SQL", "Blob Storage"],
    },
    "gcp": {
        "name": "Google Cloud",
        "plugin_id": "pack.gcp",
        "shapes": ["Project", "Region", "VPC", "Subnet", "API Gateway", "Cloud Run", "GKE", "Pub/Sub", "Cloud SQL", "BigQuery", "Cloud Storage"],
    },
    "other": {
        "name": "Other / K8s / Infra",
        "plugin_id": "pack.k8s",
        "shapes": ["OCI", "Private Network", "K8s Namespace", "Pod", "Kafka", "Redis", "External SaaS", "Generic Service"],
    },
    "ai": {
        "name": "AI & Agents",
        "plugin_id": "pack.ai",
        "shapes": ["Agent", "Model Endpoint", "Prompt", "Retrieval", "Vector Store", "MCP Tool", "Evaluation", "Approval"],
    },
    "database": {
        "name": "Database & ERD",
        "plugin_id": "pack.database",
        "shapes": ["Schema", "Table", "View", "Column", "Index", "Key", "Stored Procedure", "Data Pipeline"],
    },
}


def export_drawio_xml(pages: list[dict], entities: list[dict], occurrences: list[dict], relationships: list[dict]) -> str:
    mxfile = ET.Element("mxfile", host="EngineeringOS", modified=datetime.now(timezone.utc).isoformat(), version="1.0")
    entity_map = {e["id"]: e for e in entities}

    for page in pages:
        diagram = ET.SubElement(mxfile, "diagram", id=page["id"], name=page["name"])
        model = ET.SubElement(diagram, "mxGraphModel", dx="1000", dy="600", grid="1", gridSize="10")
        root = ET.SubElement(model, "root")
        ET.SubElement(root, "mxCell", id="0")
        ET.SubElement(root, "mxCell", id="1", parent="0")

        page_occ = [o for o in occurrences if o.get("page_id") == page["id"]]
        occ_ids = {o["id"] for o in page_occ}
        for occ in page_occ:
            ent = entity_map.get(occ["entity_id"], {})
            style = f"rounded=1;whiteSpace=wrap;html=1;eosProvider={ent.get('provider','neutral')};eosKind={ent.get('kind','Service')};"
            cell = ET.SubElement(
                root,
                "mxCell",
                id=occ["id"],
                value=ent.get("display_name", "Component"),
                style=style,
                vertex="1",
                parent="1",
            )
            ET.SubElement(
                cell,
                "mxGeometry",
                x=str(occ.get("x", 100)),
                y=str(occ.get("y", 100)),
                width=str(occ.get("width", 160)),
                height=str(occ.get("height", 60)),
                **{"as": "geometry"},
            )

        for rel in relationships:
            if rel.get("page_id", page["id"]) == page["id"] and rel["source_occ_id"] in occ_ids and rel["target_occ_id"] in occ_ids:
                edge = ET.SubElement(
                    root,
                    "mxCell",
                    id=rel["id"],
                    value=rel.get("label", ""),
                    style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;",
                    edge="1",
                    parent="1",
                    source=rel["source_occ_id"],
                    target=rel["target_occ_id"],
                )
                ET.SubElement(edge, "mxGeometry", relative="1", **{"as": "geometry"})

    return ET.tostring(mxfile, encoding="unicode")


def import_drawio_xml(xml_text: str) -> dict[str, Any]:
    root_el = ET.fromstring(xml_text)
    pages: list[dict] = []
    entities: list[dict] = []
    occurrences: list[dict] = []
    relationships: list[dict] = []
    unsupported_items: list[str] = []

    diagrams = root_el.findall(".//diagram")
    if not diagrams:
        raise ValueError("No <diagram> elements found in .drawio XML")

    for idx, diag in enumerate(diagrams):
        page_id = diag.attrib.get("id") or f"page-{idx+1}"
        page_name = diag.attrib.get("name") or f"Page {idx+1}"
        pages.append({"id": page_id, "name": page_name})

        cells = diag.findall(".//mxCell")
        for cell in cells:
            cid = cell.attrib.get("id", "")
            if cid in ("0", "1"):
                continue
            style = cell.attrib.get("style", "")
            if "swimlane" in style or "shape=mxgraph." in style:
                unsupported_items.append(f"Cell '{cid}' uses custom draw.io style '{style[:60]}' (imported as generic shape)")

            if cell.attrib.get("vertex") == "1":
                geom = cell.find("mxGeometry")
                x = float(geom.attrib.get("x", "80")) if geom is not None else 80.0
                y = float(geom.attrib.get("y", "80")) if geom is not None else 80.0
                w = float(geom.attrib.get("width", "160")) if geom is not None else 160.0
                h = float(geom.attrib.get("height", "60")) if geom is not None else 60.0

                ent_id = f"ent-{uuid.uuid4().hex[:8]}"
                entities.append({
                    "id": ent_id,
                    "display_name": cell.attrib.get("value") or cid,
                    "kind": "Service",
                    "provider": "neutral",
                    "plugin_id": "core.neutral",
                    "owner": "Imported",
                    "revision": 1,
                    "resource_status": "proposed",
                })
                occurrences.append({
                    "id": cid,
                    "entity_id": ent_id,
                    "page_id": page_id,
                    "layer_id": "system",
                    "x": x,
                    "y": y,
                    "width": w,
                    "height": h,
                    "locked": False,
                })
            elif cell.attrib.get("edge") == "1":
                src = cell.attrib.get("source")
                tgt = cell.attrib.get("target")
                if src and tgt:
                    relationships.append({
                        "id": cid,
                        "page_id": page_id,
                        "source_occ_id": src,
                        "target_occ_id": tgt,
                        "label": cell.attrib.get("value", ""),
                        "kind": "runtime_call",
                        "provenance": "imported_drawio",
                        "verification_status": "unverified",
                    })
                else:
                    unsupported_items.append(f"Unconnected edge '{cid}' skipped")

    return {
        "pages": pages,
        "entities": entities,
        "occurrences": occurrences,
        "relationships": relationships,
        "unsupported_items": unsupported_items,
        "raw_import_xml": xml_text,
    }


def validate_mappings(mappings: list[dict], total_source_fields: int = 0) -> dict[str, Any]:
    issues: list[dict[str, str]] = []
    targets_seen: set[str] = set()

    for m in mappings:
        src = m.get("source_field", "")
        tgt = m.get("target_field", "")
        src_type = m.get("source_type", "string").upper()
        tgt_type = m.get("target_type", "string").upper()

        if not src or not tgt:
            issues.append({"severity": "high", "rule": "MISSING_REQUIRED_FIELD", "detail": f"Incomplete mapping {m.get('id')}"})
        if tgt in targets_seen:
            issues.append({"severity": "medium", "rule": "DUPLICATE_TARGET", "detail": f"Target '{tgt}' mapped multiple times"})
        targets_seen.add(tgt)

        if ("FLOAT" in src_type or "DOUBLE" in src_type) and "DECIMAL" in tgt_type:
            issues.append({"severity": "high", "rule": "PRECISION_LOSS", "detail": f"{src} ({src_type}) -> {tgt} ({tgt_type}) risks binary floating-point rounding"})
        if "DECIMAL(18,2)" in src_type and "DECIMAL(18,0)" in tgt_type:
            issues.append({"severity": "high", "rule": "SCALE_TRUNCATION", "detail": f"{src} -> {tgt} truncates 2 decimal places"})
        if m.get("nullable") and not m.get("null_handling"):
            issues.append({"severity": "medium", "rule": "NULL_HANDLING_MISSING", "detail": f"{src} -> {tgt} allows NULL without default/reject rule"})

    denom = max(total_source_fields, len(mappings), 1)
    mapped_count = len([m for m in mappings if m.get("source_field") and m.get("target_field")])
    return {
        "mapped_count": mapped_count,
        "total_fields": denom,
        "coverage_pct": round((mapped_count / denom) * 100, 1),
        "issues": issues,
    }


def analyze_field_change_impact(field_name: str, new_spec: str, mappings: list[dict], entities: list[dict]) -> dict[str, Any]:
    affected_mappings = [m for m in mappings if field_name in m.get("source_field", "") or field_name in m.get("target_field", "")]
    affected_handlers = [e["display_name"] for e in entities if e.get("kind") in ("ECS", "Lambda", "Service", "Handler", "Functions", "Cloud Run")]
    return {
        "changed_field": field_name,
        "proposed_spec": new_spec,
        "affected_mappings_count": len(affected_mappings),
        "affected_mappings": affected_mappings,
        "affected_handlers": affected_handlers or ["Payment handler"],
        "affected_tests": [f"test_{field_name.replace('.', '_')}_precision", f"test_{field_name.replace('.', '_')}_validation"],
        "affected_contracts": ["POST /payments", "PaymentCreated event"],
        "warnings": [f"Changing '{field_name}' to '{new_spec}' requires updating handler validation and regression tests."],
    }


def build_join_preview(left_table: str, left_col: str, right_table: str, right_col: str, join_type: str = "LEFT JOIN", limit: int = 25) -> dict[str, Any]:
    jt = join_type.upper()
    sql = (
        f"SELECT\n"
        f"  c.{left_col} AS customer_key,\n"
        f"  c.*,\n"
        f"  p.{right_col} AS payment_customer_key,\n"
        f"  p.amount\n"
        f"FROM {left_table} AS c\n"
        f"{jt} {right_table} AS p\n"
        f"  ON c.{left_col} = p.{right_col}\n"
        f"LIMIT {limit};"
    )
    explanation = (
        "LEFT JOIN retains all customers even when they have zero matching rows in payments (payment columns will be NULL). "
        "If one customer has N payments, that customer row multiplies N times."
        if "LEFT" in jt
        else "INNER JOIN omits customers without payments; row multiplication still occurs for 1:N relationships."
    )
    return {
        "action": "query_join",
        "ddl_executed": False,
        "foreign_key_created": False,
        "sql_preview": sql,
        "explanation": explanation,
        "sample_rows": [
            {"customer_key": "cust-101", "name": "Acme Corp", "payment_customer_key": "cust-101", "amount": "1420.00"},
            {"customer_key": "cust-102", "name": "Globex LLC (no payments)", "payment_customer_key": None, "amount": None},
        ],
    }


def propose_fk_migration(left_table: str, left_col: str, right_table: str, right_col: str) -> dict[str, Any]:
    constraint_name = f"fk_{right_table}_{right_col}"
    return {
        "action": "foreign_key",
        "ddl_executed": False,
        "destructive_warning": "Adding a foreign key acquires a SHARE ROW EXCLUSIVE lock on child table; verify orphan rows first.",
        "up_sql": f"ALTER TABLE {right_table}\n  ADD CONSTRAINT {constraint_name}\n  FOREIGN KEY ({right_col}) REFERENCES {left_table}({left_col});",
        "rollback_sql": f"ALTER TABLE {right_table}\n  DROP CONSTRAINT IF EXISTS {constraint_name};",
        "conflict_check_sql": f"SELECT COUNT(*) AS orphan_count FROM {right_table} p LEFT JOIN {left_table} c ON p.{right_col} = c.{left_col} WHERE c.{left_col} IS NULL;",
    }


def run_design_agent(
    agent_type: str,
    project_name: str,
    revision_id: str,
    environment: str,
    selected_entity: dict | None,
    entities: list[dict],
    mappings: list[dict],
    prompt_override: str = "",
) -> dict[str, Any]:
    sel_name = selected_entity["display_name"] if selected_entity else "Project Canvas"
    sel_id = selected_entity["id"] if selected_entity else "canvas"

    missing_evidence: list[str] = []
    if not selected_entity or not selected_entity.get("repository_url"):
        missing_evidence.append("No repository linked to selected component (source code paths are proposed/inferred, not verified).")
    if environment == "unbound" or not (selected_entity or {}).get("resource_id"):
        missing_evidence.append("No live telemetry or discovered cloud resource bound (runtime metrics are unavailable).")

    ops: list[dict[str, Any]] = []
    if agent_type == "mapping":
        ops = [
            {
                "op_id": f"op-{uuid.uuid4().hex[:6]}",
                "op_type": "add_mapping",
                "description": "Map API amount (POST /payments) -> Payment handler amount (exact decimal)",
                "payload": {
                    "id": f"map-{uuid.uuid4().hex[:6]}",
                    "source_field": "POST /payments.amount",
                    "source_type": "DECIMAL(18,2)",
                    "operation": "Parse exact decimal; reject <= 0",
                    "target_field": "PaymentHandler.amount",
                    "target_type": "DECIMAL(18,2)",
                    "verification_status": "proposed",
                },
                "status": "pending",
            },
            {
                "op_id": f"op-{uuid.uuid4().hex[:6]}",
                "op_type": "add_mapping",
                "description": "Map PaymentCreated.payment_id -> Risk Lambda input",
                "payload": {
                    "id": f"map-{uuid.uuid4().hex[:6]}",
                    "source_field": "PaymentCreated.payment_id",
                    "source_type": "UUID",
                    "operation": "Resolve payment; handle missing payment",
                    "target_field": "RiskLambda.payment_id",
                    "target_type": "UUID",
                    "verification_status": "proposed",
                },
                "status": "pending",
            },
        ]
    elif agent_type == "architecture":
        ops = [
            {
                "op_id": f"op-{uuid.uuid4().hex[:6]}",
                "op_type": "add_node",
                "description": "Add Dead-Letter Queue (DLQ) for failed Risk Lambda events",
                "payload": {
                    "display_name": "Risk Consumer DLQ (SQS)",
                    "kind": "SQS",
                    "provider": "aws",
                    "layer_id": "system",
                },
                "status": "pending",
            }
        ]

    summary = (
        f"**Plain-Language Summary ({agent_type.title()} Agent)**: Evaluated `{sel_name}` in `{project_name}` "
        f"(revision `{revision_id[:8]}`, environment `{environment}`). "
        + ("Proposed a numbered event-driven execution flow and identified missing repository/telemetry bindings." if selected_entity else "Prepared reviewable design recommendations.")
    )

    return {
        "agent_role": f"{agent_type}_agent",
        "model_name": "gemini-2.5-pro",
        "skill_version": "1.0.0",
        "prompt_version": "v1.0",
        "selected_ids": [sel_id],
        "base_revision_id": revision_id,
        "summary": summary,
        "assumptions": [
            f"Operating in '{environment}' environment",
            "Design changes do not execute DDL or deploy infrastructure",
        ],
        "missing_evidence": missing_evidence,
        "proposed_ops": ops,
        "required_permissions": ["project.write"] if ops else ["project.read"],
    }
