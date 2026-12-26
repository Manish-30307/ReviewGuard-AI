
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


# =========================================================
# ORGANIZATION SCHEMAS
# =========================================================

class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Organization name must contain at least 2 characters.")
        return value


class OrganizationRead(BaseModel):
    id: int
    name: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# =========================================================
# PRODUCT SCHEMAS
# =========================================================

class ProductCreate(BaseModel):
    organization_id: int = Field(gt=0)

    name: str = Field(min_length=2, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    brand: str | None = Field(default=None, max_length=100)
    sku: str | None = Field(default=None, max_length=100)
    image_url: str | None = Field(default=None, max_length=2048)

    @field_validator("name")
    @classmethod
    def validate_product_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Product name must contain at least 2 characters.")
        return value


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, max_length=100)
    brand: str | None = Field(default=None, max_length=100)
    sku: str | None = Field(default=None, max_length=100)
    image_url: str | None = Field(default=None, max_length=2048)
    status: Literal["active", "inactive"] | None = None

    @field_validator("name")
    @classmethod
    def validate_optional_product_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Product name must contain at least 2 characters.")
        return value


class ProductRead(BaseModel):
    id: int
    organization_id: int
    name: str
    description: str | None
    category: str | None
    brand: str | None
    sku: str | None
    image_url: str | None
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# =========================================================
# REVIEW SCHEMAS
# =========================================================

class ReviewCreate(BaseModel):
    product_id: int = Field(gt=0)

    title: str | None = Field(default=None, max_length=255)
    content: str = Field(min_length=1, max_length=10000)
    rating: int = Field(ge=1, le=5)

    reviewer_identifier: str | None = Field(
        default=None,
        max_length=255
    )

    review_date: datetime | None = None

    source: Literal["sample", "user_submitted"] = "user_submitted"

    @field_validator("content")
    @classmethod
    def validate_review_content(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Review content cannot be empty.")
        return value


class ReviewUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    content: str | None = Field(
        default=None,
        min_length=1,
        max_length=10000
    )
    rating: int | None = Field(default=None, ge=1, le=5)

    reviewer_identifier: str | None = Field(
        default=None,
        max_length=255
    )

    review_date: datetime | None = None

    @field_validator("content")
    @classmethod
    def validate_optional_review_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Review content cannot be empty.")
        return value


class ReviewRead(BaseModel):
    id: int
    product_id: int
    submitted_by: int | None
    organization_id: int | None
    source: str
    external_review_id: str | None
    reviewer_identifier: str | None
    title: str | None
    content: str
    rating: int
    review_date: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



# =========================================================
# SENTIMENT ANALYSIS SCHEMAS
# =========================================================

class SentimentAnalysisRead(BaseModel):
    review_id: int

    sentiment: Literal[
        "positive",
        "negative",
        "neutral"
    ] | None

    confidence: float | None

    model_version: str

    analysis_status: Literal[
        "pending",
        "completed",
        "failed"
    ]

    analyzed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)

class SentimentBatchRequest(BaseModel):
    organization_id: int = Field(gt=0)

    product_id: int | None = Field(
        default=None,
        gt=0
    )

    limit: int = Field(
        default=100,
        ge=1,
        le=100
    )

    force: bool = False

class SentimentBatchResponse(BaseModel):
    organization_id: int
    model_version: str

    processed: int
    skipped: int

    items: list[SentimentAnalysisRead]

class SentimentSummaryResponse(BaseModel):
    organization_id: int

    total_analyzed: int

    positive: int
    negative: int
    neutral: int

    average_confidence: float | None



# =========================================================
# SUSPICIOUS REVIEW DETECTION SCHEMAS
# =========================================================

class DetectionReason(BaseModel):
    code: str
    points: int
    description: str


class SuspiciousAnalysisRead(BaseModel):
    review_id: int

    risk_score: int | None

    risk_level: Literal[
        "low",
        "medium",
        "high"
    ] | None

    is_suspicious: bool | None

    detection_reasons: list[DetectionReason] | None

    model_version: str

    analysis_status: Literal[
        "pending",
        "completed",
        "failed"
    ]

    analyzed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class SuspiciousBatchRequest(BaseModel):
    organization_id: int = Field(gt=0)

    product_id: int | None = Field(
        default=None,
        gt=0
    )

    limit: int = Field(
        default=100,
        ge=1,
        le=100
    )

    force: bool = False


class SuspiciousBatchResponse(BaseModel):
    organization_id: int

    model_version: str

    processed: int

    skipped: int

    items: list[SuspiciousAnalysisRead]


class SuspiciousSummaryResponse(BaseModel):
    organization_id: int

    total_analyzed: int

    suspicious_count: int

    not_suspicious_count: int

    low_risk_count: int

    medium_risk_count: int

    high_risk_count: int

    average_risk_score: float | None

class ProductIssueExample(BaseModel):
    review_id: int
    title: str | None = None
    content: str
    rating: int
    sentiment: str
    matched_keywords: list[str]


class ProductIssueRead(BaseModel):
    id: int | None = None
    product_id: int

    issue_key: str
    issue_name: str
    description: str | None = None

    review_count: int
    negative_review_count: int

    severity: Literal["low", "medium", "high"]

    example_reviews: list[dict]

    window_days: int
    model_version: str
    detected_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ProductSummaryRead(BaseModel):
    id: int
    product_id: int

    summary_text: str
    positive_summary: str | None = None
    negative_summary: str | None = None
    review_count: int

    window_days: int
    model_version: str
    generated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductInsightsGenerateRequest(BaseModel):
    organization_id: int

    window_days: int = Field(
        default=90,
        ge=1,
        le=3650,
    )


class ProductInsightsResponse(BaseModel):
    product_id: int
    product_name: str

    review_count: int

    summary: ProductSummaryRead

    issues: list[ProductIssueRead]


class ProductIssueListResponse(BaseModel):
    product_id: int
    total_issues: int
    issues: list[ProductIssueRead]