from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.authorization import require_organization_membership
from app.dependencies import get_db, get_optional_current_user
from app.models import Product, User
from app.services.comparison_service import build_product_comparison

router = APIRouter(prefix="/products", tags=["Product Comparison"])


@router.get("/compare")
def compare_products(
    product_ids: list[int] = Query(..., min_length=2, max_length=4),
    organization_id: int | None = Query(default=None, gt=0),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    if len(set(product_ids)) != len(product_ids):
        raise HTTPException(status_code=422, detail="Select each product only once.")
    if organization_id is not None:
        if user is None or user.role != "business":
            raise HTTPException(status_code=403, detail="Business authentication is required.")
        require_organization_membership(db, user, organization_id)
        owned = db.query(Product.id).filter(
            Product.id.in_(product_ids), Product.organization_id == organization_id
        ).all()
        if len(owned) != len(product_ids):
            raise HTTPException(status_code=404, detail="One or more products were not found.")
    elif user and user.role == "business":
        # Business users may compare only products from organizations they belong to.
        from app.models import OrganizationMembership
        memberships = db.query(OrganizationMembership.organization_id).filter(
            OrganizationMembership.user_id == user.id
        ).all()
        allowed_orgs = [row[0] for row in memberships]
        owned = db.query(Product.id).filter(
            Product.id.in_(product_ids), Product.organization_id.in_(allowed_orgs), Product.status == "active"
        ).all()
        if len(owned) != len(product_ids):
            raise HTTPException(status_code=404, detail="One or more products were not found.")
    result = build_product_comparison(db, product_ids)
    if result.get("missing_product_ids"):
        raise HTTPException(status_code=404, detail="One or more active products were not found.")
    return result
