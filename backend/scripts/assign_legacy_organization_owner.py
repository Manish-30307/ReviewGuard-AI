"""Assign a legacy organization to an existing business account.

Run this manually from the backend container after creating the business account:
python scripts/assign_legacy_organization_owner.py --email owner@example.com --organization-id 1
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select
from app.database import SessionLocal
from app.models import Organization, OrganizationMembership, User


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--email", required=True)
    parser.add_argument("--organization-id", required=True, type=int)
    args = parser.parse_args()

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == args.email.strip().lower()))
        organization = db.get(Organization, args.organization_id)
        if user is None:
            print("ERROR: User not found. Register a business account first.")
            return 1
        if user.role != "business":
            print("ERROR: Only a business account can own an organization.")
            return 1
        if organization is None:
            print("ERROR: Organization not found.")
            return 1
        existing = db.scalar(select(OrganizationMembership).where(
            OrganizationMembership.organization_id == organization.id,
            OrganizationMembership.user_id == user.id,
        ))
        if existing:
            print("ERROR: This user is already a member of the organization.")
            return 1
        owner_exists = db.scalar(select(OrganizationMembership.id).where(
            OrganizationMembership.organization_id == organization.id,
            OrganizationMembership.membership_role == "owner",
        ))
        if owner_exists:
            print("ERROR: Organization already has an owner. No changes made.")
            return 1
        db.add(OrganizationMembership(
            user_id=user.id,
            organization_id=organization.id,
            membership_role="owner",
        ))
        db.commit()
        print(f"SUCCESS: {user.email} is now the owner of organization {organization.id} ({organization.name}).")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
