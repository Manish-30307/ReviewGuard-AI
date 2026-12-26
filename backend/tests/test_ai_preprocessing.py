from app.services.aspect_service import extract_aspect_sentences
from app.services.sentiment_service import aggregate_star_predictions
from app.services.suspicious_service import calculate_risk_level, normalize_review_text


def test_aspect_extraction_separates_mixed_clauses():
    pairs = extract_aspect_sentences("The camera is excellent but battery life is poor.")
    camera = [text for aspect, text in pairs if aspect == "camera"]
    battery = [text for aspect, text in pairs if aspect == "battery"]
    assert camera and battery
    assert all("but" not in text.lower() for text in camera + battery)


def test_star_scores_map_to_three_sentiment_classes():
    result = aggregate_star_predictions([
        {"label": "1 star", "score": 0.1},
        {"label": "2 stars", "score": 0.1},
        {"label": "3 stars", "score": 0.1},
        {"label": "4 stars", "score": 0.2},
        {"label": "5 stars", "score": 0.5},
    ])
    assert result == {"sentiment": "positive", "confidence": 0.7}


def test_risk_thresholds_are_stable():
    assert calculate_risk_level(29) == "low"
    assert calculate_risk_level(30) == "medium"
    assert calculate_risk_level(69) == "medium"
    assert calculate_risk_level(70) == "high"


def test_review_normalization_removes_urls_and_punctuation():
    assert normalize_review_text("Great!!! https://example.com") == "great"
