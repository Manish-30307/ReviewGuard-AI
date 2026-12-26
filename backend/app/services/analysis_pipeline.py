import logging
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Review, ReviewAnalysis
from app.services.sentiment_service import MODEL_NAME as SENTIMENT_MODEL_VERSION, predict_sentiments
from app.services.suspicious_service import DETECTION_VERSION, analyze_suspicious_reviews
from app.services.aspect_service import ASPECT_MODEL_VERSION, analyse_aspects_for_reviews

logger = logging.getLogger(__name__)



def add_pending_analysis_records(db: Session, review: Review) -> None:
    """Persist visible pending states before background inference begins."""
    versions = (SENTIMENT_MODEL_VERSION, DETECTION_VERSION, ASPECT_MODEL_VERSION)
    existing = set(db.scalars(select(ReviewAnalysis.model_version).where(
        ReviewAnalysis.review_id == review.id,
        ReviewAnalysis.model_version.in_(versions),
    )).all())
    for version in versions:
        if version not in existing:
            db.add(ReviewAnalysis(
                review_id=review.id,
                model_version=version,
                analysis_status="pending",
            ))
    db.flush()


def _mark_failed(db: Session, review_ids: list[int], model_version: str) -> None:
    try:
        rows = db.scalars(select(ReviewAnalysis).where(
            ReviewAnalysis.review_id.in_(review_ids),
            ReviewAnalysis.model_version == model_version,
        )).all()
        for row in rows:
            if row.analysis_status != "completed":
                row.analysis_status = "failed"
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Could not persist failed analysis status for model %s", model_version)

def process_reviews(db: Session, review_ids: list[int], force: bool = False) -> dict:
    if not review_ids:
        return {"requested": 0, "sentiment": 0, "suspicious": 0, "aspects": 0}
    reviews = db.scalars(select(Review).where(Review.id.in_(review_ids)).order_by(Review.id.asc())).all()
    if not reviews:
        return {"requested": len(review_ids), "sentiment": 0, "suspicious": 0, "aspects": 0}

    # Sentiment analysis is isolated so failure in one model does not prevent
    # heuristic risk and aspect processing from being attempted.
    sentiment_count = 0
    try:
        existing = db.scalars(select(ReviewAnalysis).where(
            ReviewAnalysis.review_id.in_([r.id for r in reviews]),
            ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
        )).all()
        by_id = {a.review_id: a for a in existing}
        pending = [r for r in reviews if force or not (by_id.get(r.id) and by_id[r.id].analysis_status == "completed")]
        if pending:
            predictions = predict_sentiments([r.content for r in pending])
            from datetime import datetime, timezone
            now = datetime.now(timezone.utc)
            for review, prediction in zip(pending, predictions):
                analysis = by_id.get(review.id)
                if analysis is None:
                    analysis = ReviewAnalysis(review_id=review.id, model_version=SENTIMENT_MODEL_VERSION)
                    db.add(analysis)
                analysis.sentiment = prediction["sentiment"]
                analysis.confidence = prediction["confidence"]
                analysis.analysis_status = "completed"
                analysis.analyzed_at = now
            db.commit()
            sentiment_count = len(pending)
    except Exception:
        db.rollback()
        logger.exception("Automatic sentiment analysis failed for review IDs %s", review_ids)
        _mark_failed(db, review_ids, SENTIMENT_MODEL_VERSION)

    suspicious_count = 0
    try:
        results, skipped = analyze_suspicious_reviews(db, reviews, force=force)
        suspicious_count = max(0, len(results) - skipped)
    except Exception:
        db.rollback()
        logger.exception("Automatic suspicious-review analysis failed for review IDs %s", review_ids)
        _mark_failed(db, review_ids, DETECTION_VERSION)

    aspect_count = 0
    try:
        aspect_count, _ = analyse_aspects_for_reviews(db, reviews, force=force)
    except Exception:
        db.rollback()
        logger.exception("Automatic aspect analysis failed for review IDs %s", review_ids)
        _mark_failed(db, review_ids, ASPECT_MODEL_VERSION)

    return {"requested": len(review_ids), "sentiment": sentiment_count,
            "suspicious": suspicious_count, "aspects": aspect_count}


def process_review_ids(review_ids: list[int], force: bool = False) -> None:
    db = SessionLocal()
    try:
        process_reviews(db, review_ids, force=force)
    finally:
        db.close()


def process_import_batch(review_ids: list[int]) -> None:
    """Analyse imported reviews, then refresh product-level insights once per product."""
    db = SessionLocal()
    try:
        process_reviews(db, review_ids)
        from app.models import Product
        from app.services.product_insights_service import generate_product_insights
        product_ids = db.scalars(select(Review.product_id).where(Review.id.in_(review_ids)).distinct()).all()
        for product_id in product_ids:
            product = db.get(Product, product_id)
            if product is None:
                continue
            review_count = db.scalar(select(func.count(Review.id)).where(
                Review.product_id == product_id,
            )) or 0
            if review_count < 5:
                logger.info("Skipping automatic insight refresh for product %s: fewer than five reviews", product_id)
                continue
            try:
                generate_product_insights(db, product, window_days=90)
            except ValueError:
                logger.info("Skipping product insight refresh for product %s: insufficient reviews", product_id)
            except Exception:
                db.rollback()
                logger.exception("Product insight refresh failed for product %s", product_id)
    finally:
        db.close()
