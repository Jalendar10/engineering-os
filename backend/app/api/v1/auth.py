from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, verify_password
from app.models.entities import AuditLog, Person

router = APIRouter(prefix="/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(Person).filter(Person.email == payload.email, Person.is_active.is_(True)).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token({"sub": user.id, "role": user.system_role, "org": user.organization_id})
    db.add(
        AuditLog(
            organization_id=user.organization_id,
            actor_id=user.id,
            actor_email=user.email,
            action="user_login",
            entity_type="Person",
            entity_id=user.id,
            details_json={"system_role": user.system_role},
        )
    )
    db.commit()

    return TokenResponse(
        access_token=token,
        user={
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role_title": user.role_title,
            "system_role": user.system_role,
            "organization_id": user.organization_id,
        },
    )


@router.get("/me")
def get_me(current_user: Person = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "role_title": current_user.role_title,
        "system_role": current_user.system_role,
        "organization_id": current_user.organization_id,
        "skills": current_user.skills_json,
        "availability_pct": current_user.availability_pct,
        "workload_pct": current_user.workload_pct,
    }
