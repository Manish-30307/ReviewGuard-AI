from collections import defaultdict
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Product, Review, ReviewAnalysis, ReviewAspect, ProductSummary, ProductIssue

SENTIMENT_MODEL_VERSION = "nlptown/bert-base-multilingual-uncased-sentiment"
ASPECT_MODEL_VERSION = "reviewguard-absa-v1"
SUSPICION_MODEL_VERSION = "reviewguard-suspicion-v1"
ISSUE_MODEL_VERSION = "reviewguard-aspect-v1"
SUMMARY_MODEL_VERSION = "sshleifer/distilbart-cnn-12-6"


def _percentage(part: int, total: int) -> float:
    return round((part / total) * 100, 2) if total else 0.0


def build_product_comparison(db: Session, product_ids: list[int]) -> dict:
    """Return review-derived, comparable metrics for two to four products."""
    products = db.scalars(select(Product).where(
        Product.id.in_(product_ids), Product.status == "active"
    )).all()
    by_id = {p.id: p for p in products}
    missing = [pid for pid in product_ids if pid not in by_id]
    if missing:
        return {"missing_product_ids": missing}

    result_products = []
    for product_id in product_ids:
        product = by_id[product_id]
        total_reviews = db.scalar(select(func.count(Review.id)).where(Review.product_id == product_id)) or 0
        sentiment_rows = db.execute(
            select(ReviewAnalysis.sentiment, func.count(ReviewAnalysis.id))
            .join(Review, Review.id == ReviewAnalysis.review_id)
            .where(Review.product_id == product_id,
                   ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
                   ReviewAnalysis.analysis_status == "completed")
            .group_by(ReviewAnalysis.sentiment)
        ).all()
        sentiments = {"positive": 0, "neutral": 0, "negative": 0}
        for sentiment, count in sentiment_rows:
            if sentiment in sentiments:
                sentiments[sentiment] = int(count)
        analyzed = sum(sentiments.values())

        avg_rating = db.scalar(select(func.avg(Review.rating)).where(Review.product_id == product_id))
        aspect_rows = db.execute(
            select(ReviewAspect.aspect, ReviewAspect.sentiment, func.count(ReviewAspect.id))
            .join(ReviewAnalysis, ReviewAnalysis.id == ReviewAspect.analysis_id)
            .join(Review, Review.id == ReviewAnalysis.review_id)
            .where(Review.product_id == product_id,
                   ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
                   ReviewAnalysis.analysis_status == "completed")
            .group_by(ReviewAspect.aspect, ReviewAspect.sentiment)
        ).all()
        aspect_map = defaultdict(lambda: {"positive": 0, "neutral": 0, "negative": 0})
        for aspect, sentiment, count in aspect_rows:
            if sentiment in aspect_map[aspect]:
                aspect_map[aspect][sentiment] = int(count)
        aspects = []
        for aspect, counts in sorted(aspect_map.items()):
            aspect_total = sum(counts.values())
            aspects.append({"aspect": aspect, "total": aspect_total, "counts": counts,
                            "positive_percentage": _percentage(counts["positive"], aspect_total),
                            "negative_percentage": _percentage(counts["negative"], aspect_total)})

        issues = db.scalars(select(ProductIssue).where(
            ProductIssue.product_id == product_id,
            ProductIssue.model_version == ISSUE_MODEL_VERSION,
            ProductIssue.window_days == 90,
        ).order_by(ProductIssue.negative_review_count.desc()).limit(5)).all()
        latest_review_at = db.scalar(select(func.max(Review.created_at)).where(Review.product_id == product_id))
        summary = db.scalar(select(ProductSummary).where(
            ProductSummary.product_id == product_id,
            ProductSummary.window_days == 90,
            ProductSummary.model_version == SUMMARY_MODEL_VERSION,
        ).order_by(ProductSummary.generated_at.desc()).limit(1))
        risk_rows = db.execute(
            select(ReviewAnalysis.risk_level, func.count(ReviewAnalysis.id))
            .join(Review, Review.id == ReviewAnalysis.review_id)
            .where(Review.product_id == product_id,
                   ReviewAnalysis.model_version == SUSPICION_MODEL_VERSION,
                   ReviewAnalysis.analysis_status == "completed")
            .group_by(ReviewAnalysis.risk_level)
        ).all()
        risk_counts = {"low": 0, "medium": 0, "high": 0}
        for level, count in risk_rows:
            if level in risk_counts:
                risk_counts[level] = int(count)

        result_products.append({
            "id": product.id, "name": product.name, "brand": product.brand,
            "category": product.category, "image_url": product.image_url,
            "total_reviews": int(total_reviews), "analyzed_reviews": analyzed,
            "analysis_coverage_percentage": _percentage(analyzed, int(total_reviews)),
            "average_rating": round(float(avg_rating), 2) if avg_rating is not None else None,
            "sentiment": {"counts": sentiments,
                          "percentages": {k: _percentage(v, analyzed) for k, v in sentiments.items()}},
            "risk_counts": risk_counts,
            "aspects": aspects,
            "top_issues": [{"name": i.issue_name, "review_count": i.review_count,
                            "negative_review_count": i.negative_review_count,
                            "severity": i.severity} for i in issues],
            "insights_stale": (summary is None or (latest_review_at is not None and summary.generated_at < latest_review_at)),
            "latest_review_at": latest_review_at.isoformat() if latest_review_at else None,
            "summary": ({"overall": summary.summary_text,
                         "positive": summary.positive_summary,
                         "negative": summary.negative_summary,
                         "generated_at": summary.generated_at.isoformat() if summary.generated_at else None}
                        if summary else None),
        })
    return {"products": result_products, "comparison_count": len(result_products),
            "notes": ["Sentiment percentages use completed sentiment analyses only.",
                      "Aspect percentages use completed aspect analyses only.",
                      "Missing analyses are not treated as neutral sentiment.",
                      "Issue and summary data may be stale; refresh product insights before relying on them."]}
