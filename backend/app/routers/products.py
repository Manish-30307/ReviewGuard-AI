from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_current_user, get_db, get_optional_current_user, require_role
from app.models import Organization, Product, User
from app.schemas import ProductCreate, ProductRead, ProductUpdate

router = APIRouter(prefix="/products", tags=["Products"])


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, payload.organization_id)
    product = Product(**payload.model_dump(), status="active")
    db.add(product)
    try:
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A product with this SKU already exists in this organization.") from exc
    return product


@router.get("")
def get_products(
    organization_id: int | None = Query(default=None, gt=0),
    search: str | None = None,
    category: str | None = None,
    product_status: str | None = Query(default=None, alias="status", pattern="^(active|inactive)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    statement = select(Product)
    if organization_id is not None:
        if user and user.role == "business":
            require_organization_membership(db, user, organization_id)
            statement = statement.where(Product.organization_id == organization_id)
        else:
            statement = statement.where(Product.organization_id == organization_id, Product.status == "active")
    else:
        statement = statement.where(Product.status == "active")
    if product_status and user and user.role == "business" and organization_id is not None:
        statement = statement.where(Product.status == product_status)
    if search:
        pattern = f"%{search.strip()}%"
        statement = statement.where(or_(Product.name.ilike(pattern), Product.brand.ilike(pattern), Product.category.ilike(pattern)))
    if category:
        statement = statement.where(Product.category.ilike(category.strip()))
    total = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0
    items = db.scalars(statement.order_by(Product.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {"items": items, "total": total, "page": page, "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size}


@router.get("/{product_id}", response_model=ProductRead)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    if product.status != "active":
        if not user or user.role != "business":
            raise HTTPException(status_code=404, detail="Product not found.")
        require_organization_membership(db, user, product.organization_id)
    return product


@router.patch("/{product_id}", response_model=ProductRead)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No update fields provided.")
    if updates.get("name", "valid") is None:
        raise HTTPException(status_code=422, detail="Product name cannot be null.")
    for field, value in updates.items():
        setattr(product, field, value)
    try:
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A product with this SKU already exists in this organization.") from exc
    return product


@router.delete("/{product_id}")
def deactivate_product(
    product_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    product.status = "inactive"
    db.commit()
    return {"message": "Product deactivated successfully.", "product_id": product.id}
