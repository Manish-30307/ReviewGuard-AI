from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import (
    Product,
    Review,
    ReviewAnalysis,
    ProductSummary,
    ProductIssue,
)

from app.services.summary_service import (
    summarize_text,
    MODEL_NAME as SUMMARY_MODEL_VERSION,
)

from app.services.issue_service import (
    detect_product_issues,
    ISSUE_MODEL_VERSION,
)


SENTIMENT_MODEL_VERSION = (
    "nlptown/bert-base-multilingual-uncased-sentiment"
)


def generate_product_insights(
    db: Session,
    product: Product,
    window_days: int = 90,
):
    """
    Generate and save a product summary and product issues.
    """

    cutoff_date = datetime.now(timezone.utc) - timedelta(
        days=window_days
    )

    reviews = (
        db.query(Review)
        .filter(
            Review.product_id == product.id,
            Review.created_at >= cutoff_date,
        )
        .order_by(Review.created_at.desc())
        .all()
    )

    if not reviews:
        raise ValueError(
            "No reviews are available for this product "
            "within the selected time window."
        )

    # -------------------------------------------------
    # 1. Prepare review content for summarization
    # -------------------------------------------------

    review_texts = []

    for review in reviews:

        parts = []

        if review.title:
            parts.append(review.title)

        if review.content:
            parts.append(review.content)

        text = " ".join(parts).strip()

        if text:
            review_texts.append(text)

    if not review_texts:
        raise ValueError(
            "No usable review text is available."
        )

    combined_text = "\n".join(review_texts)

    # -------------------------------------------------
    # 2. Generate AI summary
    # -------------------------------------------------

    summary_text = summarize_text(combined_text)

    # -------------------------------------------------
    # 3. Get Phase 5 sentiment results
    # -------------------------------------------------

    review_ids = [review.id for review in reviews]

    analysis_rows = (
        db.query(ReviewAnalysis)
        .filter(
            ReviewAnalysis.review_id.in_(review_ids),
            ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )
        .all()
    )

    sentiment_by_review = {}

    for analysis in analysis_rows:

        sentiment_by_review[analysis.review_id] = analysis.sentiment

    # -------------------------------------------------
    # 4. Generate sentiment-specific summaries
    # -------------------------------------------------

    positive_texts = []
    negative_texts = []
    for review in reviews:
        review_text = " ".join(part for part in [review.title, review.content] if part).strip()
        if sentiment_by_review.get(review.id) == "positive":
            positive_texts.append(review_text)
        elif sentiment_by_review.get(review.id) == "negative":
            negative_texts.append(review_text)

    positive_summary = summarize_text("\n".join(positive_texts)) if positive_texts else None
    negative_summary = summarize_text("\n".join(negative_texts)) if negative_texts else None

    # -------------------------------------------------
    # 5. Detect product problems
    # -------------------------------------------------

    detected_issues = detect_product_issues(
        reviews,
        sentiment_by_review,
    )

    # -------------------------------------------------
    # 5. Save or update product summary
    # -------------------------------------------------

    summary = (
        db.query(ProductSummary)
        .filter(
            ProductSummary.product_id == product.id,
            ProductSummary.model_version == SUMMARY_MODEL_VERSION,
            ProductSummary.window_days == window_days,
        )
        .first()
    )

    if summary is None:

        summary = ProductSummary(
            product_id=product.id,
            summary_text=summary_text,
            positive_summary=positive_summary,
            negative_summary=negative_summary,
            review_count=len(reviews),
            window_days=window_days,
            model_version=SUMMARY_MODEL_VERSION,
        )

        db.add(summary)

    else:

        summary.summary_text = summary_text
        summary.positive_summary = positive_summary
        summary.negative_summary = negative_summary
        summary.review_count = len(reviews)
        summary.generated_at = datetime.now(timezone.utc)

    # -------------------------------------------------
    # 6. Replace previous issue results for this window
    # -------------------------------------------------

    (
        db.query(ProductIssue)
        .filter(
            ProductIssue.product_id == product.id,
            ProductIssue.model_version == ISSUE_MODEL_VERSION,
            ProductIssue.window_days == window_days,
        )
        .delete(synchronize_session=False)
    )

    for issue in detected_issues:

        product_issue = ProductIssue(
            product_id=product.id,
            issue_key=issue["issue_key"],
            issue_name=issue["issue_name"],
            description=issue["description"],
            review_count=issue["review_count"],
            negative_review_count=issue["negative_review_count"],
            severity=issue["severity"],
            example_reviews=issue["example_reviews"],
            window_days=window_days,
            model_version=ISSUE_MODEL_VERSION,
        )

        db.add(product_issue)

    # -------------------------------------------------
    # 7. Commit everything together
    # -------------------------------------------------

    try:

        db.commit()

        db.refresh(summary)

    except Exception:

        db.rollback()
        raise

    return {
        "product_id": product.id,
        "product_name": product.name,
        "review_count": len(reviews),
        "summary": summary,
        "issues": detected_issues,
    }