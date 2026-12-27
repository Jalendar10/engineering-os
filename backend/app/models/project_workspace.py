import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def new_id() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Workspace(Base):
    __tablename__ = "workspaces"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    organization_id: Mapped[str] = mapped_column(String(36), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class DesignProject(Base):
    __tablename__ = "design_projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(250), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    visibility: Mapped[str] = mapped_column(String(30), default="private")
    status: Mapped[str] = mapped_column(String(30), default="draft")  # draft | active | archived
    environment: Mapped[str] = mapped_column(String(40), default="unbound")
    creation_source: Mapped[str] = mapped_column(String(40), default="blank")
    repository_url: Mapped[str] = mapped_column(String(500), default="")
    branch: Mapped[str] = mapped_column(String(120), default="main")
    cloud_accounts_json: Mapped[list] = mapped_column(JSON, default=list)
    db_connections_json: Mapped[list] = mapped_column(JSON, default=list)
    goals_json: Mapped[list] = mapped_column(JSON, default=list)
    active_revision_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by: Mapped[str] = mapped_column(String(36), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class ProjectMember(Base):
    __tablename__ = "project_members"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("design_projects.id"), index=True, nullable=False)
    person_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="editor")  # viewer | editor | reviewer | administrator
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ProjectDiagramRevision(Base):
    __tablename__ = "project_diagram_revisions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("design_projects.id"), index=True, nullable=False)
    revision_number: Mapped[int] = mapped_column(Integer, default=1)
    label: Mapped[str] = mapped_column(String(200), default="Initial draft")
    is_named_version: Mapped[bool] = mapped_column(Boolean, default=False)
    pages_json: Mapped[list] = mapped_column(JSON, default=list)
    entities_json: Mapped[list] = mapped_column(JSON, default=list)
    occurrences_json: Mapped[list] = mapped_column(JSON, default=list)
    relationships_json: Mapped[list] = mapped_column(JSON, default=list)
    layers_json: Mapped[list] = mapped_column(JSON, default=list)
    tables_json: Mapped[list] = mapped_column(JSON, default=list)
    joins_json: Mapped[list] = mapped_column(JSON, default=list)
    mappings_json: Mapped[list] = mapped_column(JSON, default=list)
    comments_json: Mapped[list] = mapped_column(JSON, default=list)
    raw_import_xml: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_email: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class AgentPatchProposal(Base):
    __tablename__ = "agent_patch_proposals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("design_projects.id"), index=True, nullable=False)
    base_revision_id: Mapped[str] = mapped_column(String(36), nullable=False)
    agent_role: Mapped[str] = mapped_column(String(80), nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), default="gemini-2.5-pro")
    skill_version: Mapped[str] = mapped_column(String(40), default="1.0.0")
    prompt_version: Mapped[str] = mapped_column(String(40), default="v1.0")
    summary: Mapped[str] = mapped_column(Text, default="")
    ops_json: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(30), default="pending")  # pending | partially_applied | applied | rejected
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class CustomDashboard(Base):
    __tablename__ = "custom_dashboards"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    project_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    widgets_json: Mapped[list] = mapped_column(JSON, default=list)
    created_by: Mapped[str] = mapped_column(String(255), default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)
