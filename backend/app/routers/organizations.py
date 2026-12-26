from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth_schemas import OrganizationMemberInvite
from app.authorization import require_organization_membership
from app.dependencies import get_current_user, get_db, require_role
from app.models import Organization, OrganizationMembership, User
from app.schemas import OrganizationCreate, OrganizationRead

router = APIRouter(prefix="/organizations", tags=["Organizations"])


@router.post("", response_model=OrganizationRead, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    organization = Organization(name=payload.name.strip())
    try:
        db.add(organization)
        db.flush()
        db.add(OrganizationMembership(
            user_id=user.id,
            organization_id=organization.id,
            membership_role="owner",
        ))
        db.commit()
        db.refresh(organization)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Unable to create organization.") from exc
    return organization


@router.get("", response_model=list[OrganizationRead])
def get_organizations(
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    return db.scalars(
        select(Organization)
        .join(OrganizationMembership)
        .where(OrganizationMembership.user_id == user.id)
        .order_by(Organization.id.desc())
    ).all()


@router.get("/{organization_id}", response_model=OrganizationRead)
def get_organization(
    organization_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise HTTPException(status_code=404, detail="Organization not found.")
    return organization


@router.get("/{organization_id}/members")
def list_members(
    organization_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    rows = db.execute(
        select(User.id, User.full_name, User.email, OrganizationMembership.membership_role,
               OrganizationMembership.created_at)
        .join(OrganizationMembership, OrganizationMembership.user_id == User.id)
        .where(OrganizationMembership.organization_id == organization_id)
        .order_by(OrganizationMembership.created_at.asc())
    ).all()
    return [
        {"id": r.id, "full_name": r.full_name, "email": r.email,
         "membership_role": r.membership_role, "joined_at": r.created_at}
        for r in rows
    ]


@router.post("/{organization_id}/members", status_code=status.HTTP_201_CREATED)
def add_member(
    organization_id: int,
    payload: OrganizationMemberInvite,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id, ("owner",))
    member = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if member is None:
        raise HTTPException(status_code=404, detail="An existing user with this email was not found.")
    if member.role != "business":
        raise HTTPException(status_code=400, detail="Only business accounts can join an organization.")
    if db.scalar(select(OrganizationMembership.id).where(
        OrganizationMembership.user_id == member.id,
        OrganizationMembership.organization_id == organization_id,
    )):
        raise HTTPException(status_code=409, detail="This user is already a member.")
    membership = OrganizationMembership(
        user_id=member.id,
        organization_id=organization_id,
        membership_role="member",
    )
    db.add(membership)
    db.commit()
    return {"message": "Member added successfully.", "user_id": member.id}


@router.delete("/{organization_id}/members/{member_user_id}")
def remove_member(
    organization_id: int,
    member_user_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id, ("owner",))
    membership = db.scalar(select(OrganizationMembership).where(
        OrganizationMembership.organization_id == organization_id,
        OrganizationMembership.user_id == member_user_id,
    ))
    if membership is None:
        raise HTTPException(status_code=404, detail="Organization member not found.")
    if membership.membership_role == "owner":
        raise HTTPException(status_code=400, detail="The organization owner cannot be removed.")
    db.delete(membership)
    db.commit()
    return {"message": "Member removed successfully."}
