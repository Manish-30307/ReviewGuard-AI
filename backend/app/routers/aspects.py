from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_current_user, get_db, require_role
from app.models import Product, Review, ReviewAnalysis, ReviewAspect, User
from app.services.aspect_service import ASPECT_MODEL_VERSION, analyse_aspects_for_reviews

router = APIRouter(prefix="/analysis/aspects", tags=["Aspect Sentiment Analysis"])


def _review_for_org(db: Session, review_id: int, organization_id: int) -> Review:
    review = db.scalar(select(Review).where(
        Review.id == review_id,
        Review.organization_id == organization_id,
    ))
    if review is None:
        raise HTTPException(status_code=404, detail="Review not found.")
    return review


@router.post("/reviews/{review_id}")
def analyse_one(
    review_id: int,
    organization_id: int = Query(gt=0),
    force: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    review = _review_for_org(db, review_id, organization_id)
    processed, skipped = analyse_aspects_for_reviews(db, [review], force=force)
    analysis = db.scalar(select(ReviewAnalysis).where(
        ReviewAnalysis.review_id == review_id,
        ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
    ))
    aspects = db.scalars(select(ReviewAspect).where(ReviewAspect.analysis_id == analysis.id)).all()
    return {"review_id": review_id, "model_version": ASPECT_MODEL_VERSION,
            "analysis_status": analysis.analysis_status, "processed": processed,
            "skipped": skipped, "aspects": aspects}


@router.post("/batch")
def analyse_batch(
    organization_id: int,
    product_id: int | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    force: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    statement = select(Review).where(Review.organization_id == organization_id)
    if not force:
        statement = statement.where(~exists(select(1).where(
            ReviewAnalysis.review_id == Review.id,
            ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )))
    if product_id is not None:
        product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
        if product is None:
            raise HTTPException(status_code=404, detail="Product not found.")
        statement = statement.where(Review.product_id == product_id)
    reviews = db.scalars(statement.order_by(Review.id.asc()).limit(limit)).all()
    processed, skipped = analyse_aspects_for_reviews(db, reviews, force=force)
    return {"organization_id": organization_id, "model_version": ASPECT_MODEL_VERSION,
            "processed": processed, "skipped": skipped}


@router.get("/products/{product_id}")
def product_aspects(
    product_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    rows = db.execute(
        select(ReviewAspect.aspect, ReviewAspect.sentiment, ReviewAspect.confidence)
        .join(ReviewAnalysis, ReviewAnalysis.id == ReviewAspect.analysis_id)
        .join(Review, Review.id == ReviewAnalysis.review_id)
        .where(Review.product_id == product_id, ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
               ReviewAnalysis.analysis_status == "completed")
    ).all()
    counts = {}
    for aspect, sentiment, confidence in rows:
        item = counts.setdefault(aspect, {"aspect": aspect, "positive": 0, "negative": 0, "neutral": 0, "mentions": 0})
        item[sentiment] += 1
        item["mentions"] += 1
    return {"product_id": product_id, "items": sorted(counts.values(), key=lambda x: x["mentions"], reverse=True)}
