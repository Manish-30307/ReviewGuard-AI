
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session

from app.dependencies import get_db, require_role
from app.authorization import require_organization_membership
from app.models import User

from app.models import Review, ReviewAnalysis

from app.schemas import (
    SuspiciousAnalysisRead,
    SuspiciousBatchRequest,
    SuspiciousBatchResponse,
    SuspiciousSummaryResponse
)

from app.services.suspicious_service import (
    DETECTION_VERSION,
    analyze_suspicious_reviews
)


router = APIRouter(
    prefix="/analysis/suspicious",
    tags=["Suspicious Review Detection"]
)


# =========================================================
# ANALYZE ONE REVIEW
# =========================================================

@router.post(
    "/reviews/{review_id}",
    response_model=SuspiciousAnalysisRead
)
def analyze_single_review(
    review_id: int,
    organization_id: int = Query(gt=0),
    force: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    review = db.scalar(
        select(Review).where(
            Review.id == review_id,
            Review.organization_id == organization_id
        )
    )

    if review is None:

        raise HTTPException(
            status_code=404,
            detail="Review not found"
        )

    try:

        results, _ = analyze_suspicious_reviews(
            db=db,
            reviews=[review],
            force=force
        )

        return results[0]

    except Exception as exc:

        raise HTTPException(
            status_code=500,
            detail="Suspicious review analysis failed."
        ) from exc


# =========================================================
# BATCH ANALYSIS
# =========================================================

@router.post(
    "/batch",
    response_model=SuspiciousBatchResponse
)
def analyze_batch(
    payload: SuspiciousBatchRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, payload.organization_id)
    statement = select(Review).where(
        Review.organization_id == payload.organization_id
    )
    if not payload.force:
        statement = statement.where(~exists(select(1).where(
            ReviewAnalysis.review_id == Review.id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )))

    if payload.product_id is not None:

        statement = statement.where(
            Review.product_id == payload.product_id
        )

    reviews = db.scalars(
        statement
        .order_by(Review.id.asc())
        .limit(payload.limit)
    ).all()

    try:

        results, skipped = analyze_suspicious_reviews(
            db=db,
            reviews=reviews,
            force=payload.force
        )

        processed = len(results) - skipped

        return {
            "organization_id": payload.organization_id,
            "model_version": DETECTION_VERSION,
            "processed": processed,
            "skipped": skipped,
            "items": results
        }

    except Exception as exc:

        raise HTTPException(
            status_code=500,
            detail="Batch suspicious review analysis failed."
        ) from exc


# =========================================================
# GET SAVED RESULT FOR ONE REVIEW
# =========================================================

@router.get(
    "/reviews/{review_id}",
    response_model=SuspiciousAnalysisRead
)
def get_suspicious_analysis(
    review_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    review = db.scalar(
        select(Review).where(
            Review.id == review_id,
            Review.organization_id == organization_id
        )
    )

    if review is None:

        raise HTTPException(
            status_code=404,
            detail="Review not found"
        )

    analysis = db.scalar(
        select(ReviewAnalysis).where(
            ReviewAnalysis.review_id == review_id,
            ReviewAnalysis.model_version == DETECTION_VERSION
        )
    )

    if analysis is None:

        raise HTTPException(
            status_code=404,
            detail="Suspicious analysis not found"
        )

    return analysis


# =========================================================
# LIST SAVED ANALYSES
# =========================================================

@router.get("")
def get_suspicious_analyses(
    organization_id: int = Query(gt=0),

    product_id: int | None = Query(
        default=None,
        gt=0
    ),

    risk_level: str | None = Query(
        default=None,
        pattern="^(low|medium|high)$"
    ),

    suspicious_only: bool = False,

    page: int = Query(default=1, ge=1),

    page_size: int = Query(
        default=10,
        ge=1,
        le=100
    ),

    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    statement = (
        select(ReviewAnalysis)
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed"
        )
    )

    if product_id is not None:

        statement = statement.where(
            Review.product_id == product_id
        )

    if risk_level:

        statement = statement.where(
            ReviewAnalysis.risk_level == risk_level
        )

    if suspicious_only:

        statement = statement.where(
            ReviewAnalysis.is_suspicious.is_(True)
        )

    total = db.scalar(
        select(func.count()).select_from(
            statement.order_by(None).subquery()
        )
    ) or 0

    items = db.scalars(
        statement
        .order_by(
            ReviewAnalysis.risk_score.desc(),
            ReviewAnalysis.id.desc()
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (
            (total + page_size - 1) // page_size
        )
    }


# =========================================================
# RISK SUMMARY
# =========================================================

@router.get(
    "/summary",
    response_model=SuspiciousSummaryResponse
)
def get_suspicious_summary(
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    statement = (
        select(
            ReviewAnalysis.risk_level,
            func.count(ReviewAnalysis.id)
        )
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed"
        )
        .group_by(ReviewAnalysis.risk_level)
    )

    rows = db.execute(statement).all()

    counts = {
        "low": 0,
        "medium": 0,
        "high": 0
    }

    for level, count in rows:

        if level in counts:
            counts[level] = count

    total = sum(counts.values())

    suspicious_count = db.scalar(
        select(func.count(ReviewAnalysis.id))
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed",
            ReviewAnalysis.is_suspicious.is_(True)
        )
    ) or 0

    average_score = db.scalar(
        select(func.avg(ReviewAnalysis.risk_score))
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == DETECTION_VERSION,
            ReviewAnalysis.analysis_status == "completed"
        )
    )

    return {
        "organization_id": organization_id,
        "total_analyzed": total,
        "suspicious_count": suspicious_count,
        "not_suspicious_count": total - suspicious_count,
        "low_risk_count": counts["low"],
        "medium_risk_count": counts["medium"],
        "high_risk_count": counts["high"],
        "average_risk_score": (
            round(float(average_score), 2)
            if average_score is not None
            else None
        )
    }
