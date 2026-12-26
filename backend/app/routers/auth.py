from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth_schemas import AuthResponse, LoginRequest, RegisterRequest, UserRead, ProfileUpdateRequest
from app.dependencies import get_current_user, get_db
from app.models import Organization, OrganizationMembership, User
from app.security import ACCESS_TOKEN_MINUTES, create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


def build_auth_response(db: Session, user: User) -> dict:
    memberships = db.execute(
        select(Organization, OrganizationMembership.membership_role)
        .join(OrganizationMembership, OrganizationMembership.organization_id == Organization.id)
        .where(OrganizationMembership.user_id == user.id)
        .order_by(Organization.id.asc())
    ).all()
    return {
        "access_token": create_access_token(str(user.id), user.role),
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "user": user,
        "organizations": [
            {"id": organization.id, "name": organization.name, "membership_role": role}
            for organization, role in memberships
        ],
    }


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if payload.role == "business" and not payload.organization_name:
        raise HTTPException(status_code=422, detail="Organization name is required for business registration.")
    if payload.role == "customer" and payload.organization_name:
        raise HTTPException(status_code=422, detail="Customers cannot create a business organization during registration.")
    existing = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
    )
    try:
        db.add(user)
        db.flush()
        if payload.role == "business":
            organization = Organization(name=payload.organization_name)
            db.add(organization)
            db.flush()
            db.add(OrganizationMembership(
                user_id=user.id,
                organization_id=organization.id,
                membership_role="owner",
            ))
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc
    return build_auth_response(db, user)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account is disabled.")
    return build_auth_response(db, user)


@router.get("/me", response_model=UserRead)
def get_me(user: User = Depends(get_current_user)):
    return user


@router.post("/logout")
def logout(user: User = Depends(get_current_user)):
    # Access tokens are stateless. The client must discard its token.
    return {"message": "Logged out. Discard the access token on the client."}


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No profile changes were provided.")
    new_password = updates.pop("new_password", None)
    current_password = updates.pop("current_password", None)
    if current_password and not new_password:
        raise HTTPException(status_code=422, detail="Provide a new password when supplying the current password.")
    if not any(value is not None for value in updates.values()) and not new_password:
        raise HTTPException(status_code=400, detail="No profile changes were provided.")
    if new_password:
        if not current_password or not verify_password(current_password, user.password_hash):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        user.password_hash = hash_password(new_password)
    for field, value in updates.items():
        if value is not None:
            setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user
