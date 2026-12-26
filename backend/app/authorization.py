from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import OrganizationMembership, User


def require_organization_membership(
    db: Session,
    user: User,
    organization_id: int,
    allowed_membership_roles: tuple[str, ...] = ("owner", "member"),
) -> OrganizationMembership:
    if user.role != "business":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Business account required.",
        )
    membership = db.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.organization_id == organization_id,
        )
    )
    if membership is None:
        # Do not reveal whether another organization's ID exists.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found.",
        )
    if membership.membership_role not in allowed_membership_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your organization role does not allow this action.",
        )
    return membership
