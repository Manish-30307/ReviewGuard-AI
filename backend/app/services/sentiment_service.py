
import re
from functools import lru_cache

from transformers import pipeline

MODEL_NAME = (
    "nlptown/bert-base-multilingual-uncased-sentiment"
)

@lru_cache(maxsize=1)
def get_sentiment_pipeline():
    """
    Load the model once and reuse it.

    device=-1 means CPU inference.
    """

    return pipeline(
        task="text-classification",
        model=MODEL_NAME,
        tokenizer=MODEL_NAME,
        device=-1
    )


def aggregate_star_predictions(review_predictions: list[dict]) -> dict:
    """Map a model's 1–5 star scores into positive/neutral/negative."""
    sentiment_scores = {"negative": 0.0, "neutral": 0.0, "positive": 0.0}
    for prediction in review_predictions:
        label = prediction["label"]
        score = float(prediction["score"])
        match = re.search(r"([1-5])", label)
        if not match:
            raise ValueError(f"Unexpected model label: {label}")
        stars = int(match.group(1))
        sentiment = "negative" if stars <= 2 else "neutral" if stars == 3 else "positive"
        sentiment_scores[sentiment] += score
    predicted_sentiment = max(sentiment_scores, key=sentiment_scores.get)
    return {"sentiment": predicted_sentiment,
            "confidence": round(sentiment_scores[predicted_sentiment], 4)}

def predict_sentiments(texts: list[str]) -> list[dict]:
    """
    Predict sentiment for multiple review texts.

    Converts five-star probabilities into:
    negative, neutral and positive.

    Confidence is the combined probability
    of the selected sentiment category.
    """

    if not texts:
        return []

    cleaned_texts = [
        re.sub(r"\s+", " ", text).strip()
        for text in texts
    ]

    if any(not text for text in cleaned_texts):
        raise ValueError("Review text cannot be empty.")

    classifier = get_sentiment_pipeline()

    predictions = classifier(
        cleaned_texts,
        truncation=True,
        max_length=512,
        top_k=None,
        batch_size=8
    )

    results = []

    for review_predictions in predictions:

        # Each review has five possible star predictions.
        if isinstance(review_predictions, dict):
            review_predictions = [review_predictions]

        results.append(aggregate_star_predictions(review_predictions))

    return results