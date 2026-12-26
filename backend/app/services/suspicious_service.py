
import re
from difflib import SequenceMatcher
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Review, ReviewAnalysis


DETECTION_VERSION = "reviewguard-suspicion-v1"


def normalize_review_text(text: str) -> str:
    """
    Normalize review content before comparing it.
    """

    text = text.lower().strip()

    text = re.sub(r"https?://\S+", " ", text)

    text = re.sub(r"[^a-z0-9\s]", " ", text)

    text = re.sub(r"\s+", " ", text)

    return text.strip()


def calculate_risk_level(score: int) -> str:
    if score < 30:
        return "low"

    if score < 70:
        return "medium"

    return "high"


def calculate_review_risk(
    db: Session,
    review: Review
) -> dict:
    """
    Calculate suspiciousness risk using review patterns.

    The score is a heuristic risk score, not a probability
    that the review is fraudulent.
    """

    score = 0
    reasons = []

    current_text = normalize_review_text(review.content)

    # -----------------------------------------------------
    # 1. Find similar reviews in the same organization
    # -----------------------------------------------------

    candidates = db.scalars(
        select(Review)
        .where(
            Review.organization_id == review.organization_id,
            Review.id != review.id
        )
        .order_by(Review.created_at.desc())
        .limit(300)
    ).all()

    exact_same_product = False
    exact_other_product = False
    near_same_product = False

    for candidate in candidates:

        candidate_text = normalize_review_text(
            candidate.content
        )

        if not candidate_text:
            continue

        same_product = (
            candidate.product_id == review.product_id
        )

        # Exact duplicate
        if current_text == candidate_text:

            if same_product:
                exact_same_product = True
            else:
                exact_other_product = True

            continue

        # Near-duplicate comparison
        if (
            same_product
            and len(current_text) >= 30
            and len(candidate_text) >= 30
        ):

            similarity = SequenceMatcher(
                None,
                current_text,
                candidate_text
            ).ratio()

            if similarity >= 0.92:
                near_same_product = True

    # Exact duplicate for the same product
    if exact_same_product:

        score += 40

        reasons.append({
            "code": "exact_duplicate_same_product",
            "points": 40,
            "description": (
                "Review content exactly matches another "
                "review for the same product."
            )
        })

    # Near duplicate for the same product
    elif near_same_product:

        score += 25

        reasons.append({
            "code": "similar_review_same_product",
            "points": 25,
            "description": (
                "Review content is highly similar to "
                "another review for the same product."
            )
        })

    # Exact duplicate for a different product
    elif exact_other_product:

        score += 15

        reasons.append({
            "code": "duplicate_across_products",
            "points": 15,
            "description": (
                "Identical review content was found "
                "for another product."
            )
        })

    # -----------------------------------------------------
    # 2. Check reviewer activity
    # -----------------------------------------------------

    reviewer_identifier = (
        review.reviewer_identifier.strip()
        if review.reviewer_identifier
        else None
    )

    if reviewer_identifier:

        cutoff = (
            datetime.now(timezone.utc)
            - timedelta(hours=24)
        )

        recent_activity = db.scalar(
            select(func.count(Review.id)).where(
                Review.organization_id == review.organization_id,
                Review.reviewer_identifier == reviewer_identifier,
                Review.created_at >= cutoff
            )
        ) or 0

        # Includes the current review.
        if recent_activity >= 5:

            score += 25

            reasons.append({
                "code": "high_reviewer_activity",
                "points": 25,
                "description": (
                    "The same reviewer identifier has "
                    "submitted at least 5 reviews within 24 hours."
                )
            })

        # -------------------------------------------------
        # 3. Repeated submissions for the same product
        # -------------------------------------------------

        same_product_activity = db.scalar(
            select(func.count(Review.id)).where(
                Review.organization_id == review.organization_id,
                Review.product_id == review.product_id,
                Review.reviewer_identifier == reviewer_identifier,
                Review.created_at >= cutoff
            )
        ) or 0

        if same_product_activity >= 3:

            score += 20

            reasons.append({
                "code": "repeated_product_submissions",
                "points": 20,
                "description": (
                    "The same reviewer identifier has "
                    "submitted at least 3 reviews for "
                    "this product within 24 hours."
                )
            })

    # -----------------------------------------------------
    # 4. Very short review content
    # -----------------------------------------------------

    if len(current_text) < 20:

        score += 5

        reasons.append({
            "code": "very_short_review",
            "points": 5,
            "description": (
                "Review content is unusually short "
                "and contains limited information."
            )
        })

    # -----------------------------------------------------
    # 5. Final risk calculation
    # -----------------------------------------------------

    score = min(score, 100)

    risk_level = calculate_risk_level(score)

    is_suspicious = score >= 70

    return {
        "risk_score": score,
        "risk_level": risk_level,
        "is_suspicious": is_suspicious,
        "detection_reasons": reasons
    }


def analyze_suspicious_reviews(
    db: Session,
    reviews: list[Review],
    force: bool = False
) -> tuple[list[ReviewAnalysis], int]:
    """
    Analyze a list of reviews and save results.

    Completed results are reused unless force=True.
    """

    if not reviews:
        return [], 0

    review_ids = [review.id for review in reviews]

    existing_analyses = db.scalars(
        select(ReviewAnalysis).where(
            ReviewAnalysis.review_id.in_(review_ids),
            ReviewAnalysis.model_version == DETECTION_VERSION
        )
    ).all()

    existing_by_review = {
        analysis.review_id: analysis
        for analysis in existing_analyses
    }

    results = []
    skipped = 0

    try:

        for review in reviews:

            analysis = existing_by_review.get(review.id)

            if (
                analysis is not None
                and analysis.analysis_status == "completed"
                and not force
            ):

                results.append(analysis)
                skipped += 1
                continue

            if analysis is None:

                analysis = ReviewAnalysis(
                    review_id=review.id,
                    model_version=DETECTION_VERSION,
                    analysis_status="pending"
                )

                db.add(analysis)

            else:

                analysis.analysis_status = "pending"

            db.flush()

            risk_result = calculate_review_risk(
                db=db,
                review=review
            )

            analysis.risk_score = risk_result["risk_score"]

            analysis.risk_level = risk_result["risk_level"]

            analysis.is_suspicious = (
                risk_result["is_suspicious"]
            )

            analysis.detection_reasons = (
                risk_result["detection_reasons"]
            )

            analysis.analysis_status = "completed"

            analysis.analyzed_at = datetime.now(timezone.utc)

            results.append(analysis)

        db.commit()

        for analysis in results:
            db.refresh(analysis)

        return results, skipped

    except Exception:

        db.rollback()
        raise
