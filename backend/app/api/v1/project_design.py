import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import AuditLog, CostRecord, Deployment, Person, Service, WorkItem
from app.models.project_workspace import (
    AgentPatchProposal,
    CustomDashboard,
    DesignProject,
    ProjectDiagramRevision,
    ProjectMember,
    Workspace,
)
from app.services.plugin_engine import PLUGIN_STORE
from app.services.project_design import (
    DEFAULT_PROJECT_LAYERS,
    SHAPE_LIBRARIES,
    analyze_field_change_impact,
    build_join_preview,
    export_drawio_xml,
    import_drawio_xml,
    propose_fk_migration,
    run_design_agent,
    validate_mappings,
)

router = APIRouter(tags=["Project Design Workspace & Custom Dashboards"])


def _ensure_default_workspace(db: Session, org_id: str) -> Workspace:
    ws = db.query(Workspace).filter(Workspace.organization_id == org_id).first()
    if not ws:
        ws = Workspace(
            organization_id=org_id,
            name="Core Engineering Workspace",
            slug="core-engineering",
            description="Default workspace for architecture, database, mapping, and AI design projects.",
        )
        db.add(ws)
        db.commit()
        db.refresh(ws)
    return ws


def _get_member_role(db: Session, project_id: str, user: Person) -> str:
    member = db.query(ProjectMember).filter(ProjectMember.project_id == project_id, ProjectMember.person_id == user.id).first()
    if member:
        return member.role
    if user.system_role == "admin":
        return "administrator"
    if user.system_role == "viewer":
        return "viewer"
    return "viewer"


def _require_project_edit(db: Session, project_id: str, user: Person) -> str:
    role = _get_member_role(db, project_id, user)
    if role == "viewer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Viewer role cannot modify project design or apply patches")
    return role


# ---------- Schemas ----------
class WorkspaceCreate(BaseModel):
    name: str
    description: str = ""


class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    creation_source: str = "blank"  # blank | template | import_diagram | import_repo | discover
    environment: str = "unbound"
    visibility: str = "private"
    repository_url: str = ""
    branch: str = "main"
    goals: list[str] = []
    drawio_xml: str | None = None


class CanvasSaveRequest(BaseModel):
    expected_revision_id: str | None = None
    pages: list[dict[str, Any]]
    entities: list[dict[str, Any]]
    occurrences: list[dict[str, Any]]
    relationships: list[dict[str, Any]]
    layers: list[dict[str, Any]]
    tables: list[dict[str, Any]] = []
    joins: list[dict[str, Any]] = []
    mappings: list[dict[str, Any]] = []


class NamedRevisionRequest(BaseModel):
    label: str
    restore_from_revision_id: str | None = None


class CommentCreate(BaseModel):
    anchor_id: str
    text: str
    is_review_task: bool = False


class MemberAddRequest(BaseModel):
    email: str
    role: str = "editor"


class DrawioImportRequest(BaseModel):
    xml: str


class JoinPreviewRequest(BaseModel):
    left_table: str
    left_col: str
    right_table: str
    right_col: str
    join_type: str = "LEFT JOIN"
    limit: int = 25


class MappingImpactRequest(BaseModel):
    field_name: str
    new_spec: str


class AgentRunRequest(BaseModel):
    agent_type: str = "architecture"  # explain | architecture | database | mapping | cloud | development | review | plugin_builder
    selected_entity_id: str | None = None
    prompt_override: str = ""


class PatchApplyRequest(BaseModel):
    accepted_op_ids: list[str] = []
    rejected_op_ids: list[str] = []


class DashboardCreate(BaseModel):
    name: str
    description: str = ""
    workspace_id: str | None = None
    project_id: str | None = None
    widgets: list[dict[str, Any]] = []


# ---------- Workspaces & Projects ----------
@router.get("/workspaces")
def list_workspaces(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _ensure_default_workspace(db, current_user.organization_id)
    items = db.query(Workspace).filter(Workspace.organization_id == current_user.organization_id).all()
    return [{"id": w.id, "name": w.name, "slug": w.slug, "description": w.description} for w in items]


@router.post("/workspaces")
def create_workspace(payload: WorkspaceCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    ws = Workspace(
        organization_id=current_user.organization_id,
        name=payload.name,
        slug=f"{payload.name.lower().replace(' ', '-')}-{uuid.uuid4().hex[:4]}",
        description=payload.description,
    )
    db.add(ws)
    db.commit()
    db.refresh(ws)
    return {"id": ws.id, "name": ws.name, "slug": ws.slug}


@router.get("/workspaces/{ws_id}/projects")
def list_workspace_projects(
    ws_id: str,
    include_archived: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: Person = Depends(get_current_user),
):
    q = db.query(DesignProject).filter(DesignProject.workspace_id == ws_id)
    if not include_archived:
        q = q.filter(DesignProject.status != "archived")
    items = q.order_by(DesignProject.updated_at.desc()).all()
    return [
        {
            "id": p.id,
            "workspace_id": p.workspace_id,
            "name": p.name,
            "description": p.description,
            "visibility": p.visibility,
            "status": p.status,
            "environment": p.environment,
            "creation_source": p.creation_source,
            "is_favorite": p.is_favorite,
            "active_revision_id": p.active_revision_id,
            "updated_at": p.updated_at.isoformat(),
        }
        for p in items
    ]


@router.post("/workspaces/{ws_id}/projects")
def create_design_project(
    ws_id: str,
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: Person = Depends(get_current_user),
):
    if current_user.system_role == "viewer":
        raise HTTPException(status_code=403, detail="Viewer role cannot create projects")

    pages = [{"id": "page-1", "name": "Architecture"}]
    entities: list[dict] = []
    occurrences: list[dict] = []
    relationships: list[dict] = []
    raw_xml = None

    if payload.creation_source == "template":
        e1 = {"id": "ent-tpl-1", "display_name": "Web Client", "kind": "User", "provider": "neutral", "plugin_id": "core.neutral", "owner": current_user.full_name, "revision": 1, "resource_status": "proposed"}
        e2 = {"id": "ent-tpl-2", "display_name": "API Service", "kind": "Service", "provider": "neutral", "plugin_id": "core.neutral", "owner": current_user.full_name, "revision": 1, "resource_status": "proposed"}
        entities = [e1, e2]
        occurrences = [
            {"id": "occ-1", "entity_id": e1["id"], "page_id": "page-1", "layer_id": "system", "x": 80, "y": 140, "width": 150, "height": 58, "locked": False},
            {"id": "occ-2", "entity_id": e2["id"], "page_id": "page-1", "layer_id": "system", "x": 340, "y": 140, "width": 160, "height": 58, "locked": False},
        ]
        relationships = [{"id": "rel-1", "page_id": "page-1", "source_occ_id": "occ-1", "target_occ_id": "occ-2", "label": "HTTPS", "kind": "runtime_call", "provenance": "manual", "verification_status": "proposed"}]
    elif payload.creation_source == "import_diagram" and payload.drawio_xml:
        parsed = import_drawio_xml(payload.drawio_xml)
        pages = parsed["pages"]
        entities = parsed["entities"]
        occurrences = parsed["occurrences"]
        relationships = parsed["relationships"]
        raw_xml = parsed["raw_import_xml"]

    proj = DesignProject(
        workspace_id=ws_id,
        name=payload.name,
        description=payload.description,
        visibility=payload.visibility or "private",
        status="draft",
        environment=payload.environment or "unbound",
        creation_source=payload.creation_source,
        repository_url=payload.repository_url,
        branch=payload.branch,
        goals_json=payload.goals,
        created_by=current_user.id,
    )
    db.add(proj)
    db.flush()

    member = ProjectMember(project_id=proj.id, person_id=current_user.id, email=current_user.email, role="administrator")
    rev = ProjectDiagramRevision(
        project_id=proj.id,
        revision_number=1,
        label="Initial draft",
        pages_json=pages,
        entities_json=entities,
        occurrences_json=occurrences,
        relationships_json=relationships,
        layers_json=DEFAULT_PROJECT_LAYERS,
        raw_import_xml=raw_xml,
        created_by_email=current_user.email,
    )
    db.add_all([member, rev])
    db.flush()
    proj.active_revision_id = rev.id

    db.add(AuditLog(organization_id=current_user.organization_id, actor_id=current_user.id, actor_email=current_user.email, action="create_design_project", entity_type="DesignProject", entity_id=proj.id, details_json={"name": proj.name, "source": proj.creation_source}))
    db.commit()
    db.refresh(proj)
    return {"id": proj.id, "name": proj.name, "active_revision_id": rev.id, "status": proj.status, "visibility": proj.visibility, "environment": proj.environment}


@router.get("/projects/{project_id}")
def get_design_project(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    members = db.query(ProjectMember).filter(ProjectMember.project_id == proj.id).all()
    patches = db.query(AgentPatchProposal).filter(AgentPatchProposal.project_id == proj.id).order_by(AgentPatchProposal.created_at.desc()).all()
    role = _get_member_role(db, proj.id, current_user)

    return {
        "project": {
            "id": proj.id,
            "workspace_id": proj.workspace_id,
            "name": proj.name,
            "description": proj.description,
            "visibility": proj.visibility,
            "status": proj.status,
            "environment": proj.environment,
            "repository_url": proj.repository_url,
            "branch": proj.branch,
            "goals": proj.goals_json,
            "is_favorite": proj.is_favorite,
            "active_revision_id": proj.active_revision_id,
            "current_user_role": role,
        },
        "revision": {
            "id": rev.id,
            "revision_number": rev.revision_number,
            "label": rev.label,
            "pages": rev.pages_json,
            "entities": rev.entities_json,
            "occurrences": rev.occurrences_json,
            "relationships": rev.relationships_json,
            "layers": rev.layers_json,
            "tables": rev.tables_json,
            "joins": rev.joins_json,
            "mappings": rev.mappings_json,
            "comments": rev.comments_json,
        } if rev else None,
        "members": [{"id": m.id, "email": m.email, "role": m.role} for m in members],
        "patches": [
            {
                "id": pt.id,
                "base_revision_id": pt.base_revision_id,
                "agent_role": pt.agent_role,
                "model_name": pt.model_name,
                "skill_version": pt.skill_version,
                "prompt_version": pt.prompt_version,
                "summary": pt.summary,
                "ops": pt.ops_json,
                "status": pt.status,
                "created_at": pt.created_at.isoformat(),
            }
            for pt in patches
        ],
    }


@router.post("/projects/{project_id}/duplicate")
def duplicate_as_template(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    src = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="Project not found")
    src_rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == src.active_revision_id).first()

    # Never copy credentials, cloud accounts, or db connection grants
    dup = DesignProject(
        workspace_id=src.workspace_id,
        name=f"{src.name} (Template Copy)",
        description=src.description,
        visibility="private",
        status="draft",
        environment="unbound",
        creation_source="template",
        cloud_accounts_json=[],
        db_connections_json=[],
        goals_json=src.goals_json,
        created_by=current_user.id,
    )
    db.add(dup)
    db.flush()
    db.add(ProjectMember(project_id=dup.id, person_id=current_user.id, email=current_user.email, role="administrator"))
    rev = ProjectDiagramRevision(
        project_id=dup.id,
        revision_number=1,
        label="Duplicated from template",
        pages_json=src_rev.pages_json if src_rev else [{"id": "page-1", "name": "Architecture"}],
        entities_json=src_rev.entities_json if src_rev else [],
        occurrences_json=src_rev.occurrences_json if src_rev else [],
        relationships_json=src_rev.relationships_json if src_rev else [],
        layers_json=src_rev.layers_json if src_rev else DEFAULT_PROJECT_LAYERS,
        tables_json=src_rev.tables_json if src_rev else [],
        mappings_json=src_rev.mappings_json if src_rev else [],
        created_by_email=current_user.email,
    )
    db.add(rev)
    db.flush()
    dup.active_revision_id = rev.id
    db.commit()
    return {"id": dup.id, "name": dup.name, "credentials_copied": False}


@router.post("/projects/{project_id}/archive")
def archive_project(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.status = "archived"
    db.commit()
    return {"id": proj.id, "status": proj.status}


@router.post("/projects/{project_id}/restore")
def restore_project(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.status = "draft"
    db.commit()
    return {"id": proj.id, "status": proj.status}


@router.post("/projects/{project_id}/favorite")
def toggle_project_favorite(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.is_favorite = not proj.is_favorite
    db.commit()
    return {"id": proj.id, "is_favorite": proj.is_favorite}


@router.post("/projects/{project_id}/members")
def add_project_member(project_id: str, payload: MemberAddRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    person = db.query(Person).filter(Person.email == payload.email).first()
    pid = person.id if person else str(uuid.uuid4())
    existing = db.query(ProjectMember).filter(ProjectMember.project_id == project_id, ProjectMember.email == payload.email).first()
    if existing:
        existing.role = payload.role
    else:
        db.add(ProjectMember(project_id=project_id, person_id=pid, email=payload.email, role=payload.role))
    db.commit()
    return {"email": payload.email, "role": payload.role}


# ---------- Canvas, Revisions, Comments & .drawio ----------
@router.put("/projects/{project_id}/canvas")
def save_canvas_draft(project_id: str, payload: CanvasSaveRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if payload.expected_revision_id and proj.active_revision_id != payload.expected_revision_id:
        raise HTTPException(status_code=409, detail="Revision conflict detected; reload latest revision before saving")

    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    rev.pages_json = payload.pages
    rev.entities_json = payload.entities
    rev.occurrences_json = payload.occurrences
    rev.relationships_json = payload.relationships
    rev.layers_json = payload.layers
    rev.tables_json = payload.tables
    rev.joins_json = payload.joins
    rev.mappings_json = payload.mappings
    proj.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "saved", "revision_id": rev.id, "saved_at": proj.updated_at.isoformat()}


@router.get("/projects/{project_id}/revisions")
def list_revisions(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    revs = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.project_id == project_id).order_by(ProjectDiagramRevision.revision_number.desc()).all()
    return [
        {
            "id": r.id,
            "revision_number": r.revision_number,
            "label": r.label,
            "is_named_version": r.is_named_version,
            "entity_count": len(r.entities_json),
            "relationship_count": len(r.relationships_json),
            "mapping_count": len(r.mappings_json),
            "created_by_email": r.created_by_email,
            "created_at": r.created_at.isoformat(),
        }
        for r in revs
    ]


@router.post("/projects/{project_id}/revisions")
def create_named_revision(project_id: str, payload: NamedRevisionRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    src_rev_id = payload.restore_from_revision_id or proj.active_revision_id
    src_rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == src_rev_id).first()
    max_num = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.project_id == project_id).count()

    new_rev = ProjectDiagramRevision(
        project_id=project_id,
        revision_number=max_num + 1,
        label=payload.label,
        is_named_version=True,
        pages_json=src_rev.pages_json,
        entities_json=src_rev.entities_json,
        occurrences_json=src_rev.occurrences_json,
        relationships_json=src_rev.relationships_json,
        layers_json=src_rev.layers_json,
        tables_json=src_rev.tables_json,
        joins_json=src_rev.joins_json,
        mappings_json=src_rev.mappings_json,
        comments_json=src_rev.comments_json,
        created_by_email=current_user.email,
    )
    db.add(new_rev)
    db.flush()
    proj.active_revision_id = new_rev.id
    db.commit()
    return {"id": new_rev.id, "revision_number": new_rev.revision_number, "label": new_rev.label}


@router.post("/projects/{project_id}/comments")
def add_comment(project_id: str, payload: CommentCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    comments = list(rev.comments_json or [])
    comment = {
        "id": f"cmt-{uuid.uuid4().hex[:6]}",
        "anchor_id": payload.anchor_id,
        "text": payload.text,
        "is_review_task": payload.is_review_task,
        "author": current_user.email,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    comments.insert(0, comment)
    rev.comments_json = comments
    db.commit()
    return comment


@router.get("/projects/{project_id}/shapes")
def get_available_shapes(project_id: str, current_user: Person = Depends(get_current_user)):
    libs = {}
    for key, lib in SHAPE_LIBRARIES.items():
        plugin = PLUGIN_STORE.get(lib["plugin_id"])
        enabled = True if not plugin else (plugin["installed"] and plugin["enabled"])
        libs[key] = {**lib, "enabled": enabled}
    return {"libraries": libs}


@router.get("/projects/{project_id}/export/drawio")
def export_project_drawio(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    xml_str = export_drawio_xml(rev.pages_json, rev.entities_json, rev.occurrences_json, rev.relationships_json)
    return {"filename": f"{proj.name.lower().replace(' ', '-')}.drawio", "xml": xml_str}


@router.post("/projects/{project_id}/import/drawio")
def import_project_drawio(project_id: str, payload: DrawioImportRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    parsed = import_drawio_xml(payload.xml)
    max_num = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.project_id == project_id).count()
    new_rev = ProjectDiagramRevision(
        project_id=project_id,
        revision_number=max_num + 1,
        label="Imported .drawio",
        is_named_version=True,
        pages_json=parsed["pages"],
        entities_json=parsed["entities"],
        occurrences_json=parsed["occurrences"],
        relationships_json=parsed["relationships"],
        layers_json=DEFAULT_PROJECT_LAYERS,
        raw_import_xml=parsed["raw_import_xml"],
        created_by_email=current_user.email,
    )
    db.add(new_rev)
    db.flush()
    proj.active_revision_id = new_rev.id
    db.commit()
    return {
        "revision_id": new_rev.id,
        "pages": len(parsed["pages"]),
        "nodes": len(parsed["occurrences"]),
        "connections": len(parsed["relationships"]),
        "unsupported_items": parsed["unsupported_items"],
    }


# ---------- Database & Mapping ----------
@router.post("/projects/{project_id}/database/join-preview")
def preview_db_join(project_id: str, payload: JoinPreviewRequest, current_user: Person = Depends(get_current_user)):
    return build_join_preview(payload.left_table, payload.left_col, payload.right_table, payload.right_col, payload.join_type, payload.limit)


@router.post("/projects/{project_id}/database/fk-proposal")
def preview_fk_migration(project_id: str, payload: JoinPreviewRequest, current_user: Person = Depends(get_current_user)):
    return propose_fk_migration(payload.left_table, payload.left_col, payload.right_table, payload.right_col)


@router.post("/projects/{project_id}/mapping/validate")
def validate_project_mappings(project_id: str, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    return validate_mappings(rev.mappings_json)


@router.post("/projects/{project_id}/mapping/impact")
def mapping_change_impact(project_id: str, payload: MappingImpactRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    return analyze_field_change_impact(payload.field_name, payload.new_spec, rev.mappings_json, rev.entities_json)


# ---------- Design Agents & Patch Proposals ----------
@router.post("/projects/{project_id}/agents/run")
def run_project_design_agent(project_id: str, payload: AgentRunRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    sel = next((e for e in rev.entities_json if e["id"] == payload.selected_entity_id), None) if payload.selected_entity_id else None

    result = run_design_agent(
        payload.agent_type,
        proj.name,
        rev.id,
        proj.environment,
        sel,
        rev.entities_json,
        rev.mappings_json,
        payload.prompt_override,
    )
    patch = None
    if result["proposed_ops"]:
        patch = AgentPatchProposal(
            project_id=proj.id,
            base_revision_id=rev.id,
            agent_role=result["agent_role"],
            model_name=result["model_name"],
            skill_version=result["skill_version"],
            prompt_version=result["prompt_version"],
            summary=result["summary"],
            ops_json=result["proposed_ops"],
            status="pending",
        )
        db.add(patch)
        db.commit()
        db.refresh(patch)

    return {**result, "patch_id": patch.id if patch else None}


@router.post("/projects/{project_id}/patches/{patch_id}/apply")
def apply_agent_patch(project_id: str, patch_id: str, payload: PatchApplyRequest, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    _require_project_edit(db, project_id, current_user)
    proj = db.query(DesignProject).filter(DesignProject.id == project_id).first()
    patch = db.query(AgentPatchProposal).filter(AgentPatchProposal.id == patch_id, AgentPatchProposal.project_id == project_id).first()
    if not patch:
        raise HTTPException(status_code=404, detail="Patch proposal not found")
    if patch.base_revision_id != proj.active_revision_id:
        raise HTTPException(status_code=409, detail="Stale patch: project revision changed since patch was generated")

    rev = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.id == proj.active_revision_id).first()
    mappings = list(rev.mappings_json or [])
    entities = list(rev.entities_json or [])
    occurrences = list(rev.occurrences_json or [])
    ops = list(patch.ops_json or [])

    for op in ops:
        if op["op_id"] in payload.accepted_op_ids and op["status"] == "pending":
            op["status"] = "accepted"
            if op["op_type"] == "add_mapping":
                mappings.append(op["payload"])
            elif op["op_type"] == "add_node":
                eid = f"ent-{uuid.uuid4().hex[:8]}"
                entities.append({"id": eid, **op["payload"], "owner": "Agent Proposed", "revision": rev.revision_number + 1, "resource_status": "proposed"})
                occurrences.append({"id": f"occ-{uuid.uuid4().hex[:6]}", "entity_id": eid, "page_id": rev.pages_json[0]["id"], "layer_id": op["payload"].get("layer_id", "system"), "x": 520, "y": 240, "width": 160, "height": 58, "locked": False})
        elif op["op_id"] in payload.rejected_op_ids and op["status"] == "pending":
            op["status"] = "rejected"

    max_num = db.query(ProjectDiagramRevision).filter(ProjectDiagramRevision.project_id == project_id).count()
    new_rev = ProjectDiagramRevision(
        project_id=project_id,
        revision_number=max_num + 1,
        label=f"Applied patch from {patch.agent_role}",
        is_named_version=False,
        pages_json=rev.pages_json,
        entities_json=entities,
        occurrences_json=occurrences,
        relationships_json=rev.relationships_json,
        layers_json=rev.layers_json,
        tables_json=rev.tables_json,
        joins_json=rev.joins_json,
        mappings_json=mappings,
        comments_json=rev.comments_json,
        created_by_email=current_user.email,
    )
    db.add(new_rev)
    db.flush()
    proj.active_revision_id = new_rev.id
    patch.ops_json = ops
    patch.status = "applied" if all(o["status"] != "pending" for o in ops) else "partially_applied"
    db.commit()
    return {"revision_id": new_rev.id, "patch_status": patch.status, "ops": ops}


# ---------- Custom Dashboards ----------
@router.get("/dashboards")
def list_dashboards(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    items = db.query(CustomDashboard).order_by(CustomDashboard.updated_at.desc()).all()
    if not items:
        default_dash = CustomDashboard(
            name="Executive Engineering & FinOps Custom View",
            description="Custom user-configurable dashboard with Bar, Line, KPI, and Notes widgets",
            created_by=current_user.email,
            widgets_json=[
                {"id": "w-1", "type": "kpi", "title": "Active Services", "datasource": "services_count", "span": 1},
                {"id": "w-2", "type": "bar", "title": "Monthly Cost by Service ($)", "datasource": "service_costs", "span": 2},
                {"id": "w-3", "type": "line", "title": "Deployment P95 Latency Trend (ms)", "datasource": "deploy_p95", "span": 2},
                {"id": "w-4", "type": "donut", "title": "Work Distribution (Human vs AI)", "datasource": "work_distribution", "span": 1},
            ],
        )
        db.add(default_dash)
        db.commit()
        db.refresh(default_dash)
        items = [default_dash]
    return [
        {
            "id": d.id,
            "name": d.name,
            "description": d.description,
            "widgets": d.widgets_json,
            "created_by": d.created_by,
            "updated_at": d.updated_at.isoformat(),
        }
        for d in items
    ]


@router.post("/dashboards")
def create_dashboard(payload: DashboardCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    dash = CustomDashboard(
        name=payload.name,
        description=payload.description,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        widgets_json=payload.widgets,
        created_by=current_user.email,
    )
    db.add(dash)
    db.commit()
    db.refresh(dash)
    return {"id": dash.id, "name": dash.name, "widgets": dash.widgets_json}


@router.put("/dashboards/{dash_id}")
def update_dashboard(dash_id: str, payload: DashboardCreate, db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    dash = db.query(CustomDashboard).filter(CustomDashboard.id == dash_id).first()
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")
    dash.name = payload.name
    dash.description = payload.description
    dash.widgets_json = payload.widgets
    db.commit()
    return {"id": dash.id, "name": dash.name, "widgets": dash.widgets_json}


@router.get("/dashboards/datasources")
def get_dashboard_datasources(db: Session = Depends(get_db), current_user: Person = Depends(get_current_user)):
    svcs = db.query(Service).all()
    deps = db.query(Deployment).order_by(Deployment.deployed_at.asc()).all()
    works = db.query(WorkItem).all()
    costs = db.query(CostRecord).all()
    return {
        "services_count": {"value": len(svcs), "unit": "services"},
        "service_costs": [{"label": s.name, "value": s.monthly_cost_usd} for s in svcs],
        "deploy_p95": [{"label": d.version, "value": d.p95_after_ms} for d in deps],
        "work_distribution": [
            {"label": "Human", "value": sum(1 for w in works if w.assignee_type == "human")},
            {"label": "AI Agent", "value": sum(1 for w in works if w.assignee_type == "agent")},
            {"label": "Hybrid", "value": sum(1 for w in works if w.assignee_type == "hybrid")},
        ],
        "finops_breakdown": [{"label": c.dimension_name, "value": c.amount_usd} for c in costs],
    }
