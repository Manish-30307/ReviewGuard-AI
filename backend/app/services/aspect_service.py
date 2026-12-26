import re
from collections import defaultdict
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Review, ReviewAnalysis, ReviewAspect
from app.services.sentiment_service import predict_sentiments

# Versioned separately from the product-issue detector, which retains
# reviewguard-aspect-v1 for compatibility with existing ProductIssue rows.
ASPECT_MODEL_VERSION = "reviewguard-absa-v1"

ASPECT_TERMS = {
    "battery": ("battery", "battery life", "backup", "charging", "charge"),
    "camera": ("camera", "photo", "photos", "picture", "pictures", "video quality"),
    "display": ("display", "screen", "brightness", "resolution"),
    "performance": ("performance", "speed", "lag", "processor", "ram"),
    "design": ("design", "look", "looks", "appearance", "weight"),
    "price_value": ("price", "cost", "value for money", "expensive", "cheap"),
    "build_quality": ("build quality", "build", "durability", "material"),
    "audio": ("sound", "speaker", "audio", "volume", "microphone"),
    "software": ("software", "app", "apps", "update", "updates", "operating system"),
    "delivery": ("delivery", "shipping", "packaging", "arrived", "late delivery"),
    "customer_service": ("customer service", "support", "service", "refund", "replacement"),
}


def _sentences(text: str) -> list[str]:
    sentence_parts = re.split(r"(?<=[.!?;])\s+|[\r\n]+", text)
    clauses = []
    for sentence in sentence_parts:
        clauses.extend(re.split(r"\b(?:but|however|although|whereas)\b", sentence, flags=re.IGNORECASE))
    return [part.strip() for part in clauses if part.strip()]


def _contains_aspect(sentence: str, terms: tuple[str, ...]) -> bool:
    lowered = sentence.lower()
    return any(term in lowered for term in terms)


def extract_aspect_sentences(review_text: str) -> list[tuple[str, str]]:
    """Extract (aspect, clause) pairs without invoking the ML classifier."""
    sentences = _sentences(review_text)
    matches: list[tuple[str, str]] = []
    for aspect, terms in ASPECT_TERMS.items():
        for sentence in sentences:
            if _contains_aspect(sentence, terms):
                matches.append((aspect, sentence))
    return matches


def analyse_aspects_for_review(db: Session, review: Review, force: bool = False) -> ReviewAnalysis:
    analysis = db.scalar(select(ReviewAnalysis).where(
        ReviewAnalysis.review_id == review.id,
        ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
    ))
    if analysis and analysis.analysis_status == "completed" and not force:
        return analysis

    if analysis is None:
        analysis = ReviewAnalysis(
            review_id=review.id,
            model_version=ASPECT_MODEL_VERSION,
            analysis_status="pending",
        )
        db.add(analysis)
        db.flush()
    else:
        analysis.analysis_status = "pending"
        db.query(ReviewAspect).filter(
            ReviewAspect.analysis_id == analysis.id
        ).delete(synchronize_session=False)

    review_text = f"{review.title or ''}. {review.content}"
    aspect_sentences = extract_aspect_sentences(review_text)

    if aspect_sentences:
        predictions = predict_sentiments([sentence for _, sentence in aspect_sentences])
        grouped: dict[str, list[dict]] = defaultdict(list)
        for (aspect, _), prediction in zip(aspect_sentences, predictions):
            grouped[aspect].append(prediction)

        aspect_rows = []
        for aspect, aspect_predictions in grouped.items():
            totals = {"positive": 0.0, "negative": 0.0, "neutral": 0.0}
            for prediction in aspect_predictions:
                totals[prediction["sentiment"]] += float(prediction["confidence"])
            sentiment = max(totals, key=totals.get)
            confidence = totals[sentiment] / len(aspect_predictions)
            aspect_rows.append(ReviewAspect(
                analysis_id=analysis.id,
                aspect=aspect,
                sentiment=sentiment,
                confidence=round(min(1.0, confidence), 4),
            ))
        db.add_all(aspect_rows)
        sentiment_totals = {"positive": 0, "negative": 0, "neutral": 0}
        for row in aspect_rows:
            sentiment_totals[row.sentiment] += 1
        analysis.sentiment = max(sentiment_totals, key=sentiment_totals.get)
        analysis.confidence = round(
            sum(float(row.confidence or 0) for row in aspect_rows) / len(aspect_rows), 4
        )
    else:
        analysis.sentiment = "neutral"
        analysis.confidence = 0.0

    analysis.analysis_status = "completed"
    analysis.analyzed_at = datetime.now(timezone.utc)
    db.flush()
    return analysis


def analyse_aspects_for_reviews(db: Session, reviews: list[Review], force: bool = False) -> tuple[int, int]:
    processed = skipped = 0
    try:
        for review in reviews:
            existing = db.scalar(select(ReviewAnalysis).where(
                ReviewAnalysis.review_id == review.id,
                ReviewAnalysis.model_version == ASPECT_MODEL_VERSION,
            ))
            if existing and existing.analysis_status == "completed" and not force:
                skipped += 1
                continue
            analyse_aspects_for_review(db, review, force=force)
            processed += 1
        db.commit()
        return processed, skipped
    except Exception:
        db.rollback()
        raise
