from collections import deque
from typing import Any

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.entities import KGEdge, KGNode


def upsert_node(
    db: Session,
    entity_type: str,
    entity_id: str,
    name: str,
    summary: str = "",
    metadata_json: dict | None = None,
    owner_team_id: str | None = None,
) -> KGNode:
    node = (
        db.query(KGNode)
        .filter(KGNode.entity_type == entity_type, KGNode.entity_id == entity_id)
        .first()
    )
    if node:
        node.name = name
        node.summary = summary
        if metadata_json is not None:
            node.metadata_json = metadata_json
        if owner_team_id is not None:
            node.owner_team_id = owner_team_id
    else:
        node = KGNode(
            entity_type=entity_type,
            entity_id=entity_id,
            name=name,
            summary=summary,
            metadata_json=metadata_json or {},
            owner_team_id=owner_team_id,
        )
        db.add(node)
        db.flush()
    return node


def link_nodes(
    db: Session,
    source_node_id: str,
    target_node_id: str,
    relationship_type: str,
    source_system: str = "engineering_os",
    discovery_method: str = "manual_verified",
    confidence: float = 1.0,
    evidence_json: dict | None = None,
) -> KGEdge:
    existing = (
        db.query(KGEdge)
        .filter(
            KGEdge.source_node_id == source_node_id,
            KGEdge.target_node_id == target_node_id,
            KGEdge.relationship_type == relationship_type,
        )
        .first()
    )
    if existing:
        existing.confidence = confidence
        existing.discovery_method = discovery_method
        if evidence_json:
            existing.evidence_json = evidence_json
        return existing
    edge = KGEdge(
        source_node_id=source_node_id,
        target_node_id=target_node_id,
        relationship_type=relationship_type,
        source_system=source_system,
        discovery_method=discovery_method,
        confidence=confidence,
        evidence_json=evidence_json or {},
    )
    db.add(edge)
    db.flush()
    return edge


def get_entity_neighborhood(db: Session, entity_id: str, max_depth: int = 2) -> dict[str, Any]:
    start_node = db.query(KGNode).filter(or_(KGNode.entity_id == entity_id, KGNode.id == entity_id)).first()
    if not start_node:
        return {"root": None, "nodes": [], "edges": []}

    visited_ids = {start_node.id}
    queue = deque([(start_node.id, 0)])
    collected_edges: dict[str, KGEdge] = {}

    while queue:
        current_id, depth = queue.popleft()
        if depth >= max_depth:
            continue
        edges = (
            db.query(KGEdge)
            .filter(or_(KGEdge.source_node_id == current_id, KGEdge.target_node_id == current_id))
            .all()
        )
        for edge in edges:
            collected_edges[edge.id] = edge
            neighbor_id = edge.target_node_id if edge.source_node_id == current_id else edge.source_node_id
            if neighbor_id not in visited_ids:
                visited_ids.add(neighbor_id)
                queue.append((neighbor_id, depth + 1))

    nodes = db.query(KGNode).filter(KGNode.id.in_(visited_ids)).all()
    return {
        "root": {
            "id": start_node.id,
            "entity_type": start_node.entity_type,
            "entity_id": start_node.entity_id,
            "name": start_node.name,
        },
        "nodes": [
            {
                "id": n.id,
                "entity_type": n.entity_type,
                "entity_id": n.entity_id,
                "name": n.name,
                "summary": n.summary,
                "metadata": n.metadata_json,
            }
            for n in nodes
        ],
        "edges": [
            {
                "id": e.id,
                "source": e.source_node_id,
                "target": e.target_node_id,
                "relationship_type": e.relationship_type,
                "discovery_method": e.discovery_method,
                "confidence": e.confidence,
                "evidence": e.evidence_json,
            }
            for e in collected_edges.values()
        ],
    }


def compute_impact_analysis(db: Session, entity_id: str, max_depth: int = 3) -> dict[str, Any]:
    neighborhood = get_entity_neighborhood(db, entity_id, max_depth=max_depth)
    if not neighborhood["root"]:
        return {"root": None, "impacted_by_type": {}, "total_impacted": 0, "nodes": [], "edges": []}

    root_id = neighborhood["root"]["id"]
    impacted_by_type: dict[str, list[dict]] = {}
    for node in neighborhood["nodes"]:
        if node["id"] == root_id:
            continue
        impacted_by_type.setdefault(node["entity_type"], []).append(node)

    return {
        "root": neighborhood["root"],
        "total_impacted": len(neighborhood["nodes"]) - 1,
        "impacted_by_type": impacted_by_type,
        "nodes": neighborhood["nodes"],
        "edges": neighborhood["edges"],
    }


def global_search(db: Session, query: str, limit: int = 25) -> list[dict[str, Any]]:
    q = f"%{query.strip()}%"
    nodes = (
        db.query(KGNode)
        .filter(or_(KGNode.name.ilike(q), KGNode.summary.ilike(q), KGNode.entity_type.ilike(q)))
        .limit(limit)
        .all()
    )
    return [
        {
            "id": n.id,
            "entity_type": n.entity_type,
            "entity_id": n.entity_id,
            "name": n.name,
            "summary": n.summary,
            "metadata": n.metadata_json,
        }
        for n in nodes
    ]
