2.1 Authentication module
Features:
- User registration.
- User login.
- JWT access token.
- Password hashing using Argon2.
- Role-based authorization.
- Logout on the frontend.
- Protected routes.
Registration request example:
{
  "full_name": "John Smith",
  "email": "john@example.com",
  "password": "SecurePassword123",
  "role": "business"
}


The backend will validate the request, hash the password and create the account.

For business accounts, organization creation and membership will also be handled during onboarding.
2.2 Product management module
Business users can create products.

Product information:
- Product name.
- Description.
- Category.
- Brand.
- SKU.
- Image URL.
- Product status.
Example:
{
  "name": "Samsung Galaxy S25",
  "description": "Samsung flagship smartphone",
  "category": "Smartphones",
  "brand": "Samsung",
  "sku": "SAM-S25-001"
}


Each product belongs to an organization.
2.3 Review management module
Reviews can enter the platform through three sources:
1. Sample dataset.
2. Manual user submission.
3. CSV upload.
Each review contains:
- Product ID.
- Review title.
- Review content.
- Rating.
- Review source.
- Reviewer identifier, when available.
- Review date.
- Creation timestamp.
Example:
{
  "product_id": 1,
  "title": "Excellent phone",
  "content": "The display is excellent but battery backup is poor.",
  "rating": 3,
  "source": "user_submitted"
}


Ratings will be restricted to 1–5.
2.4 Sentiment analysis module
The system will classify reviews into:
- Positive.
- Negative.
- Neutral.
Example result:
{
  "review_id": 101,
  "sentiment": "negative",
  "confidence": 0.94,
  "model_version": "sentiment-v1"
}


We will store the confidence score between 0 and 1.

For mixed reviews, we will additionally develop aspect-based sentiment analysis so that different product features can have different sentiment labels.
2.5 Suspicious review detection module
Our detection engine will use multiple independent signals.
Signal	Description
Exact duplicates	Identical review text
Text similarity	Highly similar review content
Repetitive patterns	Similar language structures
Reviewer activity	Unusual repeated activity
Rating patterns	Potentially unusual rating behaviour
Example:
{
  "review_id": 101,
  "risk_score": 87,
  "risk_level": "high",
  "is_suspicious": true,
  "detection_reasons": [
    "High text similarity with existing reviews",
    "Repeated review pattern"
  ]
}


The risk score will range from 0 to 100.

Initial risk thresholds:
Score	Classification
0–29	Low
30–69	Medium
70–100	High
These are initial engineering thresholds. We will evaluate and calibrate them against labelled test data during Phase 9.
2.6 Review summarization module
The summarization engine will generate:
- Overall product review summary.
- Positive feedback summary.
- Negative feedback summary.
- Frequently appreciated features.
- Frequently criticized features.
Example:
{
  "product_id": 1,
  "total_reviews": 1000,
  "overall_summary": "Customers generally appreciate the display and camera quality. However, battery performance is a recurring concern.",
  "positive_summary": "Customers appreciate the display and camera.",
  "negative_summary": "Many customers report battery-related problems."
}


We will use batch processing and hierarchical summarization for large datasets.
2.7 Product problem identification
The system should identify frequently reported product issues.

Example output:
{
  "product_id": 1,
  "issues": [
    {
      "issue": "Battery draining",
      "frequency": 450,
      "sentiment": "negative"
    },
    {
      "issue": "Heating problems",
      "frequency": 320,
      "sentiment": "negative"
    }
  ]
}


The actual implementation will group semantically related complaints rather than simply counting identical words.
2.8 Analytics dashboard
The dashboard will contain the following metrics:
Products
Total products

Reviews
Total analyzed reviews

Sentiment
Positive / negative / neutral

Risk
High-risk reviews


Other dashboard sections:
- Sentiment distribution chart.
- Sentiment trend over time.
- Frequently reported product issues.
- Suspicious review distribution.
- Most appreciated product features.
- Product-wise comparisons.