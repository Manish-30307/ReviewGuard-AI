
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session

from app.dependencies import get_db, require_role
from app.authorization import require_organization_membership
from app.models import User

from app.models import Review, ReviewAnalysis

from app.schemas import (
    SentimentAnalysisRead,
    SentimentBatchRequest,
    SentimentBatchResponse,
    SentimentSummaryResponse
)

from app.services.sentiment_service import (
    MODEL_NAME,
    predict_sentiments
)

router = APIRouter(
    prefix="/analysis/sentiment",
    tags=["Sentiment Analysis"]
)

def get_or_create_analysis(
    db: Session,
    review: Review
) -> ReviewAnalysis:

    analysis = db.scalar(
        select(ReviewAnalysis).where(
            ReviewAnalysis.review_id == review.id,
            ReviewAnalysis.model_version == MODEL_NAME
        )
    )

    if analysis is None:

        analysis = ReviewAnalysis(
            review_id=review.id,
            model_version=MODEL_NAME,
            analysis_status="pending"
        )

        db.add(analysis)
        db.flush()

    return analysis

def analyze_reviews(
    db: Session,
    reviews: list[Review],
    force: bool = False
):
    """
    Analyze reviews and save their sentiment results.

    Existing completed analyses are reused unless force=True.
    """

    if not reviews:
        return [], 0

    review_ids = [review.id for review in reviews]

    existing_analyses = db.scalars(
        select(ReviewAnalysis).where(
            ReviewAnalysis.review_id.in_(review_ids),
            ReviewAnalysis.model_version == MODEL_NAME
        )
    ).all()

    existing_by_review = {
        analysis.review_id: analysis
        for analysis in existing_analyses
    }

    pending_reviews = []
    pending_analyses = []
    skipped = 0

    for review in reviews:

        analysis = existing_by_review.get(review.id)

        if (
            analysis is not None
            and analysis.analysis_status == "completed"
            and not force
        ):
            skipped += 1
            continue

        if analysis is None:

            analysis = ReviewAnalysis(
                review_id=review.id,
                model_version=MODEL_NAME,
                analysis_status="pending"
            )

            db.add(analysis)

        else:

            analysis.analysis_status = "pending"
            analysis.sentiment = None
            analysis.confidence = None
            analysis.analyzed_at = None

        pending_reviews.append(review)
        pending_analyses.append(analysis)

    if not pending_reviews:
        return [], skipped

    # Ensure analysis records exist before inference.
    db.flush()

    try:

        predictions = predict_sentiments([
            review.content
            for review in pending_reviews
        ])

        current_time = datetime.now(timezone.utc)

        for analysis, prediction in zip(
            pending_analyses,
            predictions
        ):

            analysis.sentiment = prediction["sentiment"]

            analysis.confidence = prediction["confidence"]

            analysis.analysis_status = "completed"

            analysis.analyzed_at = current_time

        db.commit()

        for analysis in pending_analyses:
            db.refresh(analysis)

        return pending_analyses, skipped

    except Exception as exc:

        for analysis in pending_analyses:
            analysis.analysis_status = "failed"

        db.commit()

        raise HTTPException(
            status_code=503,
            detail=(
                "Sentiment model could not process the reviews. "
                "Check backend logs and model availability."
            )
        ) from exc

# =========================================================
# ANALYZE ONE REVIEW
# =========================================================

@router.post(
    "/reviews/{review_id}",
    response_model=SentimentAnalysisRead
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

    analyses, _ = analyze_reviews(
        db=db,
        reviews=[review],
        force=force
    )

    if analyses:
        return analyses[0]

    existing = db.scalar(
        select(ReviewAnalysis).where(
            ReviewAnalysis.review_id == review.id,
            ReviewAnalysis.model_version == MODEL_NAME
        )
    )

    return existing

# =========================================================
# ANALYZE MULTIPLE REVIEWS
# =========================================================

@router.post(
    "/batch",
    response_model=SentimentBatchResponse
)
def analyze_batch(
    payload: SentimentBatchRequest,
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
            ReviewAnalysis.model_version == MODEL_NAME,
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

    analyses, skipped = analyze_reviews(
        db=db,
        reviews=reviews,
        force=payload.force
    )

    return {
        "organization_id": payload.organization_id,
        "model_version": MODEL_NAME,
        "processed": len(analyses),
        "skipped": skipped,
        "items": analyses
    }

# =========================================================
# GET SAVED SENTIMENT ANALYSIS
# =========================================================

@router.get(
    "/reviews/{review_id}",
    response_model=SentimentAnalysisRead
)
def get_review_sentiment(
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
            ReviewAnalysis.model_version == MODEL_NAME
        )
    )

    if analysis is None:

        raise HTTPException(
            status_code=404,
            detail="Sentiment analysis not found for this review"
        )

    return analysis

# =========================================================
# SENTIMENT SUMMARY
# =========================================================

@router.get(
    "/summary",
    response_model=SentimentSummaryResponse
)
def get_sentiment_summary(
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    statement = (
        select(
            ReviewAnalysis.sentiment,
            func.count(ReviewAnalysis.id)
        )
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == MODEL_NAME,
            ReviewAnalysis.analysis_status == "completed"
        )
        .group_by(ReviewAnalysis.sentiment)
    )

    rows = db.execute(statement).all()

    counts = {
        "positive": 0,
        "negative": 0,
        "neutral": 0
    }

    for sentiment, count in rows:

        if sentiment in counts:
            counts[sentiment] = count

    total = sum(counts.values())

    average_confidence = db.scalar(
        select(
            func.avg(ReviewAnalysis.confidence)
        )
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id
        )
        .where(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == MODEL_NAME,
            ReviewAnalysis.analysis_status == "completed"
        )
    )

    return {
        "organization_id": organization_id,
        "total_analyzed": total,
        "positive": counts["positive"],
        "negative": counts["negative"],
        "neutral": counts["neutral"],
        "average_confidence": (
            float(average_confidence)
            if average_confidence is not None
            else None
        )
    }