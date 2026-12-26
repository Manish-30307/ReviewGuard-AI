from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_db, get_optional_current_user, require_role
from app.models import Product, ProductSummary, ProductIssue, Review, User
from app.schemas import (
    ProductInsightsGenerateRequest, ProductInsightsResponse,
    ProductSummaryRead, ProductIssueListResponse,
)
from app.services.product_insights_service import generate_product_insights
from app.services.summary_service import MODEL_NAME as SUMMARY_MODEL_VERSION

router = APIRouter(prefix="/analysis/products", tags=["Product Insights"])
# SUMMARY_MODEL_VERSION = "sshleifer/distilbart-cnn-12-6"
ISSUE_MODEL_VERSION = "reviewguard-absa-v1"


def _get_product(db: Session, product_id: int, user: User | None = None) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    if product.status != "active":
        if user is None or user.role != "business":
            raise HTTPException(status_code=404, detail="Product not found.")
        require_organization_membership(db, user, product.organization_id)
    return product


@router.post("/{product_id}/generate", response_model=ProductInsightsResponse)
def generate_insights(
    product_id: int,
    request: ProductInsightsGenerateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, request.organization_id)
    product = db.scalar(select(Product).where(
        Product.id == product_id,
        Product.organization_id == request.organization_id,
    ))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    try:
        result = generate_product_insights(db, product, request.window_days)
        return {
            "product_id": result["product_id"],
            "product_name": result["product_name"],
            "review_count": result["review_count"],
            "summary": result["summary"],
            "issues": [
                {"product_id": product_id, **issue, "window_days": request.window_days,
                 "model_version": ISSUE_MODEL_VERSION}
                for issue in result["issues"]
            ],
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Product insight generation failed. Check backend logs and model availability.") from exc


@router.get("/{product_id}/summary", response_model=ProductSummaryRead)
def get_product_summary(
    product_id: int,
    window_days: int = Query(default=90, ge=1, le=3650),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    product = _get_product(db, product_id, user)
    summary = db.scalar(select(ProductSummary).where(
        ProductSummary.product_id == product_id,
        ProductSummary.window_days == window_days,
        ProductSummary.model_version == SUMMARY_MODEL_VERSION,
    ))
    if summary is None:
        raise HTTPException(status_code=404, detail="Product summary has not been generated yet.")
    return summary


@router.get("/{product_id}/issues", response_model=ProductIssueListResponse)
def get_product_issues(
    product_id: int,
    window_days: int = Query(default=90, ge=1, le=3650),
    severity: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
):
    product = _get_product(db, product_id, user)
    query = select(ProductIssue).where(
        ProductIssue.product_id == product_id,
        ProductIssue.window_days == window_days,
        ProductIssue.model_version == ISSUE_MODEL_VERSION,
    )
    if severity:
        severity = severity.lower()
        if severity not in {"low", "medium", "high"}:
            raise HTTPException(status_code=400, detail="Invalid severity. Use low, medium or high.")
        query = query.where(ProductIssue.severity == severity)
    issues = db.scalars(query.order_by(ProductIssue.negative_review_count.desc(), ProductIssue.review_count.desc())).all()
    return {"product_id": product_id, "total_issues": len(issues), "issues": issues}


@router.get("/{product_id}/freshness")
def get_insight_freshness(
    product_id: int,
    organization_id: int = Query(gt=0),
    window_days: int = Query(default=90, ge=1, le=3650),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    latest_review = db.scalar(select(func.max(Review.created_at)).where(Review.product_id == product_id))
    summary = db.scalar(select(ProductSummary).where(
        ProductSummary.product_id == product_id,
        ProductSummary.window_days == window_days,
        ProductSummary.model_version == SUMMARY_MODEL_VERSION,
    ))
    latest_issue_detection = db.scalar(select(func.max(ProductIssue.detected_at)).where(
        ProductIssue.product_id == product_id,
        ProductIssue.window_days == window_days,
        ProductIssue.model_version == ISSUE_MODEL_VERSION,
    ))
    summary_stale = summary is None or (latest_review is not None and summary.generated_at < latest_review)
    issue_checked_at = latest_issue_detection or (summary.generated_at if summary else None)
    issues_stale = issue_checked_at is None or (latest_review is not None and issue_checked_at < latest_review)
    return {
        "product_id": product_id,
        "latest_review_at": latest_review,
        "summary_generated_at": summary.generated_at if summary else None,
        "issues_detected_at": latest_issue_detection,
        "summary_stale": summary_stale,
        "issues_stale": issues_stale,
        "needs_refresh": summary_stale or issues_stale,
    }
