import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def new_id() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class StudioAgent(Base):
    __tablename__ = "studio_agents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str | None] = mapped_column(String(36), index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    agent_type: Mapped[str] = mapped_column(String(60), default="architecture_review")
    status: Mapped[str] = mapped_column(String(30), default="draft")  # draft | active | archived
    owner_email: Mapped[str] = mapped_column(String(255), default="")
    active_version_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioAgentVersion(Base):
    __tablename__ = "studio_agent_versions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    agent_id: Mapped[str] = mapped_column(ForeignKey("studio_agents.id"), index=True, nullable=False)
    version_label: Mapped[str] = mapped_column(String(40), default="v1")
    business_objective: Mapped[str] = mapped_column(Text, default="")
    model_provider: Mapped[str] = mapped_column(String(60), default="Google Gemini")
    model_name: Mapped[str] = mapped_column(String(100), default="gemini-2.5-pro")
    temperature: Mapped[float] = mapped_column(Float, default=0.2)
    system_prompt: Mapped[str] = mapped_column(Text, default="")
    skills_json: Mapped[list] = mapped_column(JSON, default=list)
    tools_json: Mapped[list] = mapped_column(JSON, default=list)
    knowledge_json: Mapped[list] = mapped_column(JSON, default=list)
    memory_config_json: Mapped[dict] = mapped_column(JSON, default=dict)
    workflow_nodes_json: Mapped[list] = mapped_column(JSON, default=list)
    workflow_edges_json: Mapped[list] = mapped_column(JSON, default=list)
    permissions_json: Mapped[list] = mapped_column(JSON, default=list)
    guardrails_json: Mapped[list] = mapped_column(JSON, default=list)
    eval_criteria_json: Mapped[list] = mapped_column(JSON, default=list)
    deployment_config_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioThread(Base):
    __tablename__ = "studio_threads"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    agent_id: Mapped[str] = mapped_column(ForeignKey("studio_agents.id"), index=True, nullable=False)
    agent_version_id: Mapped[str] = mapped_column(String(36), nullable=False)
    title: Mapped[str] = mapped_column(String(250), default="New Thread")
    environment: Mapped[str] = mapped_column(String(40), default="development")
    status: Mapped[str] = mapped_column(String(30), default="completed")
    messages_json: Mapped[list] = mapped_column(JSON, default=list)
    total_tokens: Mapped[int] = mapped_column(Integer, default=0)
    total_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    user_email: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioCheckpoint(Base):
    __tablename__ = "studio_checkpoints"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    thread_id: Mapped[str] = mapped_column(ForeignKey("studio_threads.id"), index=True, nullable=False)
    step_index: Mapped[int] = mapped_column(Integer, default=0)
    node_id: Mapped[str] = mapped_column(String(80), nullable=False)
    node_label: Mapped[str] = mapped_column(String(200), nullable=False)
    state_before_json: Mapped[dict] = mapped_column(JSON, default=dict)
    state_after_json: Mapped[dict] = mapped_column(JSON, default=dict)
    tool_args_json: Mapped[dict] = mapped_column(JSON, default=dict)
    tool_result_json: Mapped[dict] = mapped_column(JSON, default=dict)
    duration_ms: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(30), default="completed")
    data_origin: Mapped[str] = mapped_column(String(40), default="fixture_controlled")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioMemoryEntry(Base):
    __tablename__ = "studio_memory_entries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    namespace: Mapped[str] = mapped_column(String(120), index=True, default="project")
    memory_type: Mapped[str] = mapped_column(String(40), default="semantic")  # short_term|long_term|semantic|episodic|procedural
    scope: Mapped[str] = mapped_column(String(30), default="shared_project")  # private_user|shared_project|shared_org
    owner_email: Mapped[str] = mapped_column(String(255), default="")
    key: Mapped[str] = mapped_column(String(200), nullable=False)
    value_text: Mapped[str] = mapped_column(Text, default="")
    source_ref: Mapped[str] = mapped_column(String(250), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioPrompt(Base):
    __tablename__ = "studio_prompts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    prompt_type: Mapped[str] = mapped_column(String(40), default="system")
    version: Mapped[str] = mapped_column(String(30), default="v1.0")
    template_text: Mapped[str] = mapped_column(Text, default="")
    variables_json: Mapped[list] = mapped_column(JSON, default=list)
    review_status: Mapped[str] = mapped_column(String(30), default="approved")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioSkill(Base):
    __tablename__ = "studio_skills"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    scope: Mapped[str] = mapped_column(String(40), default="project")  # global|org|project|agent|role|plugin
    version: Mapped[str] = mapped_column(String(30), default="1.0.0")
    markdown_body: Mapped[str] = mapped_column(Text, default="")
    required_tools_json: Mapped[list] = mapped_column(JSON, default=list)
    is_trusted: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioDataset(Base):
    __tablename__ = "studio_datasets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    purpose: Mapped[str] = mapped_column(String(60), default="agent_evaluation")
    revision: Mapped[str] = mapped_column(String(30), default="rev-1")
    examples_json: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioExperiment(Base):
    __tablename__ = "studio_experiments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    dataset_id: Mapped[str] = mapped_column(String(36), nullable=False)
    agent_v1_id: Mapped[str] = mapped_column(String(36), nullable=False)
    agent_v2_id: Mapped[str] = mapped_column(String(36), nullable=False)
    results_json: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(30), default="completed")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class StudioReviewItem(Base):
    __tablename__ = "studio_review_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    thread_id: Mapped[str] = mapped_column(String(36), nullable=False)
    reviewer_email: Mapped[str] = mapped_column(String(255), default="")
    decision: Mapped[str] = mapped_column(String(30), default="pending")  # pending|pass|fail
    human_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    feedback: Mapped[str] = mapped_column(Text, default="")
    original_auto_score: Mapped[float] = mapped_column(Float, default=0.92)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
