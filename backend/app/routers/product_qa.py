import re
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.models import Product, ProductIssue, ProductSummary, Review, ReviewAnalysis
from app.qa_schemas import ProductQuestionRequest, ProductQuestionResponse
from app.services.sentiment_service import MODEL_NAME as SENTIMENT_MODEL_VERSION
from app.services.qa_service import answer_from_review, QA_MODEL_NAME

router = APIRouter(prefix="/products", tags=["Product Review Q&A"])
STOPWORDS = {"about", "after", "again", "also", "among", "because", "before", "being", "between", "could", "does", "from", "have", "having", "into", "more", "most", "much", "other", "please", "product", "should", "their", "there", "these", "they", "this", "those", "what", "when", "where", "which", "while", "with", "would", "your", "does", "tell", "show", "give", "review", "reviews", "customer", "customers"}


def _tokens(text: str) -> set[str]:
    return {token for token in re.findall(r"[a-z0-9]+", text.lower()) if len(token) > 2 and token not in STOPWORDS}


@router.get("/{product_id}/sentiment-summary")
def get_public_product_sentiment(product_id: int, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None or product.status != "active":
        raise HTTPException(status_code=404, detail="Product not found.")
    rows = db.execute(
        select(ReviewAnalysis.sentiment, func.count(ReviewAnalysis.id))
        .join(Review, Review.id == ReviewAnalysis.review_id)
        .where(
            Review.product_id == product_id,
            ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
            ReviewAnalysis.analysis_status == "completed",
        )
        .group_by(ReviewAnalysis.sentiment)
    ).all()
    counts = {"positive": 0, "negative": 0, "neutral": 0}
    for sentiment, count in rows:
        if sentiment in counts:
            counts[sentiment] = count
    total = sum(counts.values())
    total_reviews = db.scalar(select(func.count(Review.id)).where(Review.product_id == product_id)) or 0
    average_rating = db.scalar(select(func.avg(Review.rating)).where(Review.product_id == product_id))
    return {
        "product_id": product_id,
        "total_reviews": total_reviews,
        "average_rating": round(float(average_rating), 2) if average_rating is not None else None,
        "analysed_reviews": total,
        "distribution": [
            {"sentiment": key, "count": value, "percentage": round(value * 100 / total, 2) if total else 0}
            for key, value in counts.items()
        ],
    }


@router.post("/{product_id}/qa", response_model=ProductQuestionResponse)
def ask_product_question(
    product_id: int,
    payload: ProductQuestionRequest,
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if product is None or product.status != "active":
        raise HTTPException(status_code=404, detail="Product not found.")

    question_tokens = _tokens(payload.question)
    if not question_tokens:
        raise HTTPException(status_code=422, detail="Question must contain meaningful search terms.")

    # Retrieve only reviews belonging to this product. The answer is deliberately
    # extractive and evidence-backed; no unsupported generative claim is made.
    reviews = db.scalars(
        select(Review)
        .where(Review.product_id == product_id)
        .order_by(Review.created_at.desc())
        .limit(2000)
    ).all()

    ranked = []
    for review in reviews:
        text = f"{review.title or ''} {review.content}"
        tokens = _tokens(text)
        overlap = len(question_tokens & tokens)
        if overlap:
            score = overlap / max(len(question_tokens), 1)
            ranked.append((score, review))
    ranked.sort(key=lambda item: (item[0], item[1].created_at), reverse=True)
    selected = [review for _, review in ranked[:payload.limit]]

    limitations = []
    if len(reviews) < 5:
        limitations.append("The product has fewer than five stored reviews; findings may not represent all customers.")
    answer_method = "evidence_retrieval"
    answer_model_version = None
    if not selected:
        answer = "I could not find enough review evidence that directly addresses this question. Try asking about a specific feature such as battery, camera, display, delivery or performance."
        limitations.append("No reviews matched the question terms. No conclusion has been inferred.")
    else:
        sentiment_rows = db.execute(
            select(ReviewAnalysis.sentiment)
            .join(Review, Review.id == ReviewAnalysis.review_id)
            .where(Review.product_id == product_id,
                   Review.id.in_([r.id for r in selected]),
                   ReviewAnalysis.model_version == SENTIMENT_MODEL_VERSION,
                   ReviewAnalysis.analysis_status == "completed")
        ).all()
        sentiment_counts = Counter(row[0] for row in sentiment_rows if row[0])
        evidence_phrases = [
            (review.title or review.content).strip().replace("\n", " ")[:180]
            for review in selected
        ]
        answer_parts = [f"I found {len(selected)} relevant review(s) among {len(reviews)} stored reviews for {product.name}."]
        if sentiment_counts:
            dominant = sentiment_counts.most_common(1)[0]
            answer_parts.append(f"Among the relevant reviews with completed sentiment analysis, {dominant[0]} sentiment is most common ({dominant[1]} review(s)).")
        answer_parts.append("The matching customer feedback includes: " + "; ".join(f'“{phrase}”' for phrase in evidence_phrases[:3]) + ".")
        matching_issues = db.scalars(select(ProductIssue).where(
            ProductIssue.product_id == product_id,
            ProductIssue.model_version == "reviewguard-aspect-v1",
        )).all()
        issue_names = [issue.issue_name for issue in matching_issues if _tokens(issue.issue_name) & question_tokens]
        if issue_names:
            answer_parts.append("Previously detected recurring issue(s) related to this question: " + ", ".join(issue_names[:3]) + ".")
        saved_summary = db.scalar(select(ProductSummary).where(
            ProductSummary.product_id == product_id,
            ProductSummary.model_version == "sshleifer/distilbart-cnn-12-6",
        ).order_by(ProductSummary.generated_at.desc()))
        if saved_summary and (_tokens(saved_summary.summary_text) & question_tokens):
            answer_parts.append("The latest saved product summary also mentions: " + saved_summary.summary_text[:350])
        answer = " ".join(answer_parts)
        if len(selected) < 3:
            limitations.append("Fewer than three reviews matched; treat this as limited evidence rather than a representative conclusion.")
        if len(sentiment_rows) < len(selected):
            limitations.append("Some matching reviews do not yet have completed sentiment analysis; sentiment statistics use analysed reviews only.")

    evidence = [
        {
            "review_id": review.id,
            "title": review.title,
            "excerpt": review.content[:500],
            "rating": review.rating,
            "review_date": review.review_date.isoformat() if review.review_date else None,
        }
        for review in selected
    ]
    return {
        "product_id": product_id,
        "question": payload.question,
        "answer": answer,
        "evidence_count": len(selected),
        "answer_method": answer_method,
        "model_version": answer_model_version,
        "evidence": evidence,
        "limitations": limitations,
    }
