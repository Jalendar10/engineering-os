from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import agent_studio, auth, integration_hub, model_studio, modules, platform, plugins, project_design, visual_studio, workflows
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.logging import logger
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_database(db)
            logger.info("EngineeringOS startup complete (demo dataset verified)")
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Unified Engineering Intelligence Platform API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(platform.router, prefix="/api/v1")
app.include_router(modules.router, prefix="/api/v1")
app.include_router(workflows.router, prefix="/api/v1")
app.include_router(visual_studio.router, prefix="/api/v1")
app.include_router(plugins.router, prefix="/api/v1")
app.include_router(integration_hub.router, prefix="/api/v1")
app.include_router(model_studio.router, prefix="/api/v1")
app.include_router(project_design.router, prefix="/api/v1")
app.include_router(agent_studio.router, prefix="/api/v1")


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME, "version": settings.APP_VERSION}
