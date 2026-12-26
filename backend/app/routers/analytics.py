
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.dependencies import get_db, require_role
from app.authorization import require_organization_membership
from app.models import User
from app.models import (
    Organization,
    Product,
    Review,
    ReviewAnalysis,
    ProductIssue,
)


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"],
)

SENTIMENT_MODEL_VERSION = (
    "nlptown/bert-base-multilingual-uncased-sentiment"
)

SUSPICIOUS_MODEL_VERSION = "reviewguard-suspicion-v1"
ISSUE_MODEL_VERSION = "reviewguard-absa-v1"


@router.get("/dashboard")
def get_dashboard_analytics(
    organization_id: int = Query(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    organization = (
        db.query(Organization)
        .filter(Organization.id == organization_id)
        .first()
    )

    if not organization:
        raise HTTPException(
            status_code=404,
            detail="Organization not found.",
        )

    # Total products
    total_products = (
        db.query(func.count(Product.id))
        .filter(Product.organization_id == organization_id)
        .scalar()
    ) or 0

    # Total reviews
    total_reviews = (
        db.query(func.count(Review.id))
        .filter(Review.organization_id == organization_id)
        .scalar()
    ) or 0

    # Sentiment analysis counts
    sentiment_rows = (
        db.query(
            ReviewAnalysis.sentiment,
            func.count(ReviewAnalysis.id),
        )
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id,
        )
        .filter(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )
        .group_by(ReviewAnalysis.sentiment)
        .all()
    )

    sentiment_counts = {
        "positive": 0,
        "negative": 0,
        "neutral": 0,
    }

    for sentiment, count in sentiment_rows:
        if sentiment in sentiment_counts:
            sentiment_counts[sentiment] = count

    analyzed_reviews = sum(sentiment_counts.values())

    sentiment_distribution = []

    for sentiment, count in sentiment_counts.items():
        percentage = (
            round((count / analyzed_reviews) * 100, 2)
            if analyzed_reviews
            else 0
        )

        sentiment_distribution.append({
            "sentiment": sentiment,
            "count": count,
            "percentage": percentage,
        })

    # Suspicious review statistics
    suspicious_rows = (
        db.query(
            ReviewAnalysis.risk_level,
            func.count(ReviewAnalysis.id),
        )
        .join(
            Review,
            Review.id == ReviewAnalysis.review_id,
        )
        .filter(
            Review.organization_id == organization_id,
            ReviewAnalysis.model_version == SUSPICIOUS_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )
        .group_by(ReviewAnalysis.risk_level)
        .all()
    )

    risk_counts = {
        "low": 0,
        "medium": 0,
        "high": 0,
    }

    for level, count in suspicious_rows:
        if level in risk_counts:
            risk_counts[level] = count

    suspicious_total = sum(risk_counts.values())

    # Reviews created in the last 30 days
    cutoff_date = datetime.now(timezone.utc) - timedelta(days=30)

    trend_rows = (
        db.query(
            func.date(Review.created_at).label("review_date"),
            func.count(Review.id).label("review_count"),
        )
        .filter(
            Review.organization_id == organization_id,
            Review.created_at >= cutoff_date,
        )
        .group_by(func.date(Review.created_at))
        .order_by(func.date(Review.created_at))
        .all()
    )

    review_trends = [
        {
            "date": str(row.review_date),
            "count": row.review_count,
        }
        for row in trend_rows
    ]

    # Product-wise review counts
    product_rows = (
        db.query(
            Product.id,
            Product.name,
            func.count(Review.id).label("review_count"),
        )
        .outerjoin(
            Review,
            Review.product_id == Product.id,
        )
        .filter(
            Product.organization_id == organization_id
        )
        .group_by(Product.id, Product.name)
        .order_by(func.count(Review.id).desc())
        .limit(10)
        .all()
    )

    product_performance = [
        {
            "product_id": row.id,
            "product_name": row.name,
            "review_count": row.review_count,
        }
        for row in product_rows
    ]

    # Frequently reported product problems
    issue_rows = (
        db.query(ProductIssue, Product.name)
        .join(
            Product,
            Product.id == ProductIssue.product_id,
        )
        .filter(
            Product.organization_id == organization_id,
            ProductIssue.model_version == ISSUE_MODEL_VERSION,
            ProductIssue.window_days == 90,
        )
        .order_by(
            ProductIssue.negative_review_count.desc(),
            ProductIssue.review_count.desc(),
        )
        .limit(10)
        .all()
    )

    top_issues = [
        {
            "product_id": issue.product_id,
            "product_name": product_name,
            "issue_name": issue.issue_name,
            "review_count": issue.review_count,
            "negative_review_count": issue.negative_review_count,
            "severity": issue.severity,
        }
        for issue, product_name in issue_rows
    ]

    return {
        "organization_id": organization_id,
        "overview": {
            "total_products": total_products,
            "total_reviews": total_reviews,
            "analyzed_reviews": analyzed_reviews,
            "unanalysed_reviews": max(
                total_reviews - analyzed_reviews,
                0,
            ),
            "suspicious_reviews": risk_counts["high"],
            "total_suspicious_analyses": suspicious_total,
        },
        "sentiment_distribution": sentiment_distribution,
        "risk_distribution": [
            {"risk_level": level, "count": count}
            for level, count in risk_counts.items()
        ],
        "review_trends": review_trends,
        "product_performance": product_performance,
        "top_issues": top_issues,
    }
