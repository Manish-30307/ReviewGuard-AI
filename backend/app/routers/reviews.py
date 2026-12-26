from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_current_user, get_db, get_optional_current_user, require_role
from app.models import Product, Review, ReviewAnalysis, User
from app.schemas import ReviewCreate, ReviewRead, ReviewUpdate
from app.services.analysis_pipeline import add_pending_analysis_records, process_review_ids
from app.services.sentiment_service import MODEL_NAME as SENTIMENT_MODEL_VERSION
from app.services.suspicious_service import DETECTION_VERSION
from app.services.aspect_service import ASPECT_MODEL_VERSION

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.post("", response_model=ReviewRead, status_code=status.HTTP_201_CREATED)
def create_review(
    payload: ReviewCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    product = db.get(Product, payload.product_id)
    if product is None or product.status != "active":
        raise HTTPException(status_code=404, detail="Active product not found.")
    if user.role == "business":
        require_organization_membership(db, user, product.organization_id)
    else:
        existing = db.scalar(select(Review.id).where(
            Review.product_id == product.id,
            Review.submitted_by == user.id,
            Review.source == "user_submitted",
        ))
        if existing:
            raise HTTPException(status_code=409, detail="You have already reviewed this product.")
    review = Review(
        product_id=product.id,
        organization_id=product.organization_id,
        submitted_by=user.id,
        source="user_submitted",
        title=payload.title,
        content=payload.content.strip(),
        rating=payload.rating,
        reviewer_identifier=payload.reviewer_identifier if user.role == "business" else None,
        review_date=payload.review_date,
    )
    db.add(review)
    db.flush()
    add_pending_analysis_records(db, review)
    db.commit()
    db.refresh(review)
    background_tasks.add_task(process_review_ids, [review.id])
    return review


@router.get("")
def get_reviews(
    organization_id: int | None = Query(default=None, gt=0),
    product_id: int | None = Query(default=None, gt=0),
    rating: int | None = Query(default=None, ge=1, le=5),
    source: str | None = Query(default=None, pattern="^(sample|user_submitted|csv_upload)$"),
    sentiment: str | None = Query(default=None, pattern="^(positive|negative|neutral)$"),
    risk_level: str | None = Query(default=None, pattern="^(low|medium|high)$"),
    search: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    statement = select(Review)
    business_view = False
    if organization_id is not None:
        if user is None or user.role != "business":
            raise HTTPException(status_code=403, detail="Business authentication is required for organization review data.")
        require_organization_membership(db, user, organization_id)
        statement = statement.where(Review.organization_id == organization_id)
        business_view = True
    elif product_id is not None:
        product = db.get(Product, product_id)
        if product is None or product.status != "active":
            raise HTTPException(status_code=404, detail="Product not found.")
        statement = statement.where(Review.product_id == product_id)
    else:
        raise HTTPException(status_code=422, detail="Provide product_id for public reviews or organization_id for business review management.")

    if product_id is not None:
        statement = statement.where(Review.product_id == product_id)
    if rating is not None:
        statement = statement.where(Review.rating == rating)
    if source:
        statement = statement.where(Review.source == source)
    if search:
        pattern = f"%{search.strip()}%"
        statement = statement.where(or_(Review.title.ilike(pattern), Review.content.ilike(pattern)))
    if date_from:
        statement = statement.where(Review.created_at >= date_from)
    if date_to:
        statement = statement.where(Review.created_at <= date_to)
    if (sentiment or risk_level) and not business_view:
        raise HTTPException(status_code=403, detail="AI analysis filters are available to authorized business users only.")
    if sentiment:
        statement = statement.where(exists(select(1).where(
            ReviewAnalysis.review_id == Review.id,
            ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
            ReviewAnalysis.sentiment == sentiment,
        )))
    if risk_level:
        statement = statement.where(exists(select(1).where(
            ReviewAnalysis.review_id == Review.id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed",
            ReviewAnalysis.risk_level == risk_level,
        )))

    total = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0
    items = db.scalars(statement.order_by(Review.created_at.desc(), Review.id.desc())
                       .offset((page - 1) * page_size).limit(page_size)).unique().all()
    if business_view:
        serialized = [ReviewRead.model_validate(item).model_dump(mode="json") for item in items]
        analysis_rows = db.scalars(select(ReviewAnalysis).where(
            ReviewAnalysis.review_id.in_([item.id for item in items]),
            ReviewAnalysis.model_version.in_([SENTIMENT_MODEL_VERSION, DETECTION_VERSION, ASPECT_MODEL_VERSION]),
        )).all() if items else []
        by_review = {}
        for analysis in analysis_rows:
            key = "sentiment" if analysis.model_version == SENTIMENT_MODEL_VERSION else "suspicious" if analysis.model_version == DETECTION_VERSION else "aspects"
            by_review.setdefault(analysis.review_id, {})[key] = {
                "status": analysis.analysis_status,
                "sentiment": analysis.sentiment,
                "confidence": float(analysis.confidence) if analysis.confidence is not None else None,
                "risk_score": analysis.risk_score,
                "risk_level": analysis.risk_level,
                "is_suspicious": analysis.is_suspicious,
                "analyzed_at": analysis.analyzed_at.isoformat() if analysis.analyzed_at else None,
            }
        for item in serialized:
            item["analysis_status"] = {
                key: by_review.get(item["id"], {}).get(key, {"status": "not_started"})
                for key in ("sentiment", "suspicious", "aspects")
            }
    else:
        # Public response deliberately excludes submitter IDs and reviewer identifiers.
        serialized = [{
            "id": item.id, "product_id": item.product_id, "source": item.source,
            "title": item.title, "content": item.content, "rating": item.rating,
            "review_date": item.review_date, "created_at": item.created_at,
        } for item in items]
    return {"items": serialized, "total": total, "page": page, "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size}


@router.get("/mine")
def get_my_reviews(
    product_id: int | None = Query(default=None, gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer")),
):
    statement = select(Review).where(Review.submitted_by == user.id, Review.source == "user_submitted")
    if product_id is not None:
        statement = statement.where(Review.product_id == product_id)
    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    items = db.scalars(statement.order_by(Review.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {"items": items, "total": total, "page": page, "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size}


@router.get("/{review_id}")
def get_review(
    review_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Review not found.")
    if user.role == "business":
        require_organization_membership(db, user, review.organization_id)
    elif review.submitted_by != user.id:
        if review.product is None or review.product.status != "active":
            raise HTTPException(status_code=404, detail="Review not found.")
        return {
            "id": review.id, "product_id": review.product_id, "source": review.source,
            "title": review.title, "content": review.content, "rating": review.rating,
            "review_date": review.review_date, "created_at": review.created_at,
        }
    return review


@router.patch("/{review_id}", response_model=ReviewRead)
def update_review(
    review_id: int,
    payload: ReviewUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Review not found.")
    if review.submitted_by != user.id:
        if user.role == "customer":
            raise HTTPException(status_code=404, detail="Review not found.")
        require_organization_membership(db, user, review.organization_id)
        if review.source == "user_submitted" and review.submitted_by is not None:
            raise HTTPException(status_code=403, detail="Business users cannot edit another user's submitted review.")
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No update fields provided.")
    if "content" in updates:
        if updates["content"] is None or not updates["content"].strip():
            raise HTTPException(status_code=422, detail="Review content cannot be empty.")
        updates["content"] = updates["content"].strip()
    for field, value in updates.items():
        setattr(review, field, value)
    db.commit()
    db.refresh(review)
    background_tasks.add_task(process_review_ids, [review.id], True)
    return review


@router.delete("/{review_id}")
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Review not found.")
    if review.submitted_by != user.id:
        if user.role == "customer":
            raise HTTPException(status_code=404, detail="Review not found.")
        require_organization_membership(db, user, review.organization_id)
        if review.source == "user_submitted" and review.submitted_by is not None:
            raise HTTPException(status_code=403, detail="Business users cannot delete another user's submitted review.")
    db.delete(review)
    db.commit()
    return {"message": "Review deleted successfully.", "review_id": review_id}
