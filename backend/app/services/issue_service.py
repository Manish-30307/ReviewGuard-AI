from collections import defaultdict


ISSUE_MODEL_VERSION = "reviewguard-aspect-v1"


# Each issue contains phrases that customers may use
# when describing the same type of problem.

ISSUE_KEYWORDS = {
    "battery": {
        "name": "Battery Problems",
        "description": "Customers report battery, charging or battery-life problems.",
        "keywords": [
            "battery",
            "battery life",
            "battery backup",
            "battery drains",
            "battery draining",
            "charging problem",
            "not charging",
            "charge issue",
            "fast battery drain",
        ],
    },

    "camera": {
        "name": "Camera Problems",
        "description": "Customers report camera quality or camera functionality problems.",
        "keywords": [
            "camera",
            "blurry photos",
            "poor camera",
            "camera quality",
            "camera not working",
            "photo quality",
            "video quality",
            "camera issue",
        ],
    },

    "display": {
        "name": "Display Problems",
        "description": "Customers report screen or display-related problems.",
        "keywords": [
            "display",
            "screen",
            "dead pixel",
            "screen flickering",
            "screen brightness",
            "touch screen",
            "touch response",
            "screen damage",
        ],
    },

    "performance": {
        "name": "Performance Problems",
        "description": "Customers report slow performance, lag or freezing.",
        "keywords": [
            "slow",
            "lag",
            "lagging",
            "hang",
            "hanging",
            "freezing",
            "freeze",
            "performance",
            "not responding",
            "crashing",
        ],
    },

    "build_quality": {
        "name": "Build Quality Problems",
        "description": "Customers report durability or physical construction problems.",
        "keywords": [
            "build quality",
            "poor quality",
            "broken",
            "cracked",
            "damaged",
            "fragile",
            "loose",
            "cheap material",
            "durability",
        ],
    },

    "delivery": {
        "name": "Delivery Problems",
        "description": "Customers report shipping or delivery-related problems.",
        "keywords": [
            "delivery",
            "late delivery",
            "delayed delivery",
            "shipping",
            "shipment",
            "not delivered",
            "wrong delivery",
            "delivery delay",
        ],
    },

    "sound": {
        "name": "Sound Problems",
        "description": "Customers report speaker, audio or sound-quality problems.",
        "keywords": [
            "speaker",
            "sound",
            "audio",
            "volume",
            "low sound",
            "sound quality",
            "microphone",
            "distorted audio",
        ],
    },

    "software": {
        "name": "Software Problems",
        "description": "Customers report application, software or connectivity problems.",
        "keywords": [
            "software",
            "software bug",
            "bug",
            "update problem",
            "app crashing",
            "application crashing",
            "wifi",
            "bluetooth",
            "connectivity",
            "connection issue",
        ],
    },

    "price": {
        "name": "Pricing Concerns",
        "description": "Customers report that the product is expensive or poor value.",
        "keywords": [
            "expensive",
            "overpriced",
            "price",
            "costly",
            "not worth the money",
            "poor value",
            "value for money",
        ],
    },

    "customer_service": {
        "name": "Customer Service Problems",
        "description": "Customers report poor support or customer service.",
        "keywords": [
            "customer service",
            "customer support",
            "support team",
            "no response",
            "refund",
            "replacement",
            "warranty",
            "service center",
        ],
    },
}


def normalize_text(text: str) -> str:
    return " ".join(
        text.lower().split()
    )


def find_matching_issues(review_text: str):
    """
    Find all issue categories mentioned in a review.
    """

    normalized = normalize_text(review_text)

    matched_issues = []

    for issue_key, issue_data in ISSUE_KEYWORDS.items():

        matched_keywords = []

        for keyword in issue_data["keywords"]:

            keyword = keyword.lower()

            if keyword in normalized:
                matched_keywords.append(keyword)

        if matched_keywords:
            matched_issues.append({
                "issue_key": issue_key,
                "issue_name": issue_data["name"],
                "description": issue_data["description"],
                "matched_keywords": matched_keywords,
            })

    return matched_issues


def calculate_severity(review_count: int, negative_count: int):
    """
    Calculate issue severity from the number of
    negative reviews mentioning the issue.
    """

    if negative_count >= 5:
        return "high"

    if negative_count >= 3:
        return "medium"

    return "low"


def detect_product_issues(reviews, sentiment_by_review):
    """
    Aggregate issues across product reviews.

    sentiment_by_review:
        {review_id: "positive" | "negative" | "neutral"}
    """

    issue_results = defaultdict(
        lambda: {
            "review_ids": set(),
            "negative_review_ids": set(),
            "examples": [],
        }
    )

    for review in reviews:

        review_text = f"{review.title or ''} {review.content or ''}"

        matched_issues = find_matching_issues(review_text)

        sentiment = sentiment_by_review.get(review.id)

        # Use the Phase 5 sentiment result when available.
        # Otherwise, use the review rating as a fallback.
        if sentiment is None:
            if review.rating <= 2:
                sentiment = "negative"
            elif review.rating >= 4:
                sentiment = "positive"
            else:
                sentiment = "neutral"

        for issue in matched_issues:

            key = issue["issue_key"]

            result = issue_results[key]

            result["review_ids"].add(review.id)

            if sentiment == "negative":
                result["negative_review_ids"].add(review.id)

            if len(result["examples"]) < 5:
                result["examples"].append({
                    "review_id": review.id,
                    "title": review.title,
                    "content": review.content[:300],
                    "rating": review.rating,
                    "sentiment": sentiment,
                    "matched_keywords": issue["matched_keywords"],
                })

    final_issues = []

    for issue_key, result in issue_results.items():

        issue_data = ISSUE_KEYWORDS[issue_key]

        total_reviews = len(result["review_ids"])

        negative_reviews = len(result["negative_review_ids"])

        final_issues.append({
            "issue_key": issue_key,
            "issue_name": issue_data["name"],
            "description": issue_data["description"],
            "review_count": total_reviews,
            "negative_review_count": negative_reviews,
            "severity": calculate_severity(
                total_reviews,
                negative_reviews,
            ),
            "example_reviews": result["examples"],
        })

    final_issues.sort(
        key=lambda item: (
            item["negative_review_count"],
            item["review_count"],
        ),
        reverse=True,
    )

    return final_issues