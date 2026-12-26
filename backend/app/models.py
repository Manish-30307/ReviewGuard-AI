
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    Column,
)

from sqlalchemy.dialects.postgresql import JSONB

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship
)

from app.database import Base


# ==========================================
# 1. USER
# ==========================================

class User(Base):

    __tablename__ = "users"

    __table_args__ = (
        CheckConstraint(
            "role IN ('customer', 'business')",
            name="ck_user_role"
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False
    )

    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    role: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    memberships: Mapped[list["OrganizationMembership"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan"
    )

    submitted_reviews: Mapped[list["Review"]] = relationship(
        back_populates="submitter"
    )


# ==========================================
# 2. ORGANIZATION
# ==========================================

class Organization(Base):

    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    name: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    memberships: Mapped[list["OrganizationMembership"]] = relationship(
        back_populates="organization",
        cascade="all, delete-orphan"
    )

    products: Mapped[list["Product"]] = relationship(
        back_populates="organization"
    )


# ==========================================
# 3. ORGANIZATION MEMBERSHIP
# ==========================================

class OrganizationMembership(Base):

    __tablename__ = "organization_memberships"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "organization_id",
            name="uq_user_organization"
        ),

        CheckConstraint(
            "membership_role IN ('owner', 'member')",
            name="ck_membership_role"
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False
    )

    membership_role: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    user: Mapped["User"] = relationship(
        back_populates="memberships"
    )

    organization: Mapped["Organization"] = relationship(
        back_populates="memberships"
    )


# ==========================================
# 4. PRODUCT
# ==========================================

class Product(Base):

    __tablename__ = "products"

    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "sku",
            name="uq_product_org_sku"
        ),

        CheckConstraint(
            "status IN ('active', 'inactive')",
            name="ck_product_status"
        ),

        Index(
            "idx_products_organization",
            "organization_id"
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False
    )

    name: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    category: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    brand: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    sku: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    image_url: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="active",
        server_default="active",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    organization: Mapped["Organization"] = relationship(
        back_populates="products"
    )

    reviews: Mapped[list["Review"]] = relationship(
        back_populates="product"
    )


# ==========================================
# 5. REVIEW
# ==========================================

class Review(Base):

    __tablename__ = "reviews"

    __table_args__ = (
        CheckConstraint(
            "rating BETWEEN 1 AND 5",
            name="ck_review_rating"
        ),

        CheckConstraint(
            "source IN ('sample', 'user_submitted', 'csv_upload')",
            name="ck_review_source"
        ),

        CheckConstraint(
            "length(trim(content)) > 0",
            name="ck_review_content"
        ),

        UniqueConstraint(
            "product_id",
            "source",
            "external_review_id",
            name="uq_external_review"
        ),

        Index("idx_reviews_product", "product_id"),

        Index("idx_reviews_source", "source"),

        Index("idx_reviews_created_at", "created_at"),

        Index("idx_reviews_organization", "organization_id"),
        Index("ix_reviews_product_created", "product_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    product_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False
    )

    submitted_by: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    organization_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True
    )

    source: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    external_review_id: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    reviewer_identifier: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    title: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    rating: Mapped[int] = mapped_column(
        SmallInteger,
        nullable=False
    )

    review_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    product: Mapped["Product"] = relationship(
        back_populates="reviews"
    )

    submitter: Mapped["User | None"] = relationship(
        back_populates="submitted_reviews"
    )

    analyses: Mapped[list["ReviewAnalysis"]] = relationship(
        back_populates="review",
        cascade="all, delete-orphan"
    )


# ==========================================
# 6. REVIEW ANALYSIS
# ==========================================

class ReviewAnalysis(Base):

    __tablename__ = "review_analyses"

    __table_args__ = (
        UniqueConstraint(
            "review_id",
            "model_version",
            name="uq_review_analysis_version"
        ),

        CheckConstraint(
            "confidence IS NULL OR confidence BETWEEN 0 AND 1",
            name="ck_analysis_confidence"
        ),

        CheckConstraint(
            "risk_score IS NULL OR risk_score BETWEEN 0 AND 100",
            name="ck_analysis_risk_score"
        ),

        CheckConstraint(
            "sentiment IS NULL OR sentiment IN ('positive', 'negative', 'neutral')",
            name="ck_analysis_sentiment"
        ),

        CheckConstraint(
            "risk_level IS NULL OR risk_level IN ('low', 'medium', 'high')",
            name="ck_analysis_risk_level"
        ),

        CheckConstraint(
            "analysis_status IN ('pending', 'completed', 'failed')",
            name="ck_analysis_status"
        ),

        Index("idx_analysis_review", "review_id"),

        Index("idx_analysis_sentiment", "sentiment"),

        Index("idx_analysis_risk", "risk_level"),
        Index("ix_review_analyses_model_status_review", "model_version", "analysis_status", "review_id"),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    review_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("reviews.id", ondelete="CASCADE"),
        nullable=False
    )

    sentiment: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True
    )

    confidence: Mapped[float | None] = mapped_column(
        Numeric(5, 4),
        nullable=True
    )

    risk_score: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    risk_level: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True
    )

    is_suspicious: Mapped[bool | None] = mapped_column(
        Boolean,
        nullable=True
    )

    detection_reasons: Mapped[list | None] = mapped_column(
        JSONB,
        nullable=True
    )

    model_version: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    analysis_status: Mapped[str] = mapped_column(
        String(30),
        default="pending",
        server_default="pending",
        nullable=False
    )

    analyzed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    review: Mapped["Review"] = relationship(
        back_populates="analyses"
    )

    aspects: Mapped[list["ReviewAspect"]] = relationship(
        back_populates="analysis",
        cascade="all, delete-orphan"
    )


# ==========================================
# 7. REVIEW ASPECT
# ==========================================

class ReviewAspect(Base):

    __tablename__ = "review_aspects"

    __table_args__ = (
        UniqueConstraint(
            "analysis_id",
            "aspect",
            name="uq_analysis_aspect"
        ),
        Index("ix_review_aspects_aspect_sentiment_analysis", "aspect", "sentiment", "analysis_id"),

        CheckConstraint(
            "sentiment IN ('positive', 'negative', 'neutral')",
            name="ck_aspect_sentiment"
        ),

        CheckConstraint(
            "confidence IS NULL OR confidence BETWEEN 0 AND 1",
            name="ck_aspect_confidence"
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    analysis_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("review_analyses.id", ondelete="CASCADE"),
        nullable=False
    )

    aspect: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    sentiment: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    confidence: Mapped[float | None] = mapped_column(
        Numeric(5, 4),
        nullable=True
    )

    analysis: Mapped["ReviewAnalysis"] = relationship(
        back_populates="aspects"
    )


# ==========================================
# 8. CSV IMPORT
# ==========================================

class CSVImport(Base):

    __tablename__ = "csv_imports"

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'processing', 'completed', 'failed')",
            name="ck_csv_import_status"
        ),

        CheckConstraint(
            "total_rows >= 0 AND successful_rows >= 0 AND failed_rows >= 0",
            name="ck_csv_import_counts"
        ),

        Index(
            "idx_csv_import_organization",
            "organization_id"
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False
    )

    uploaded_by: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="pending",
        server_default="pending",
        nullable=False
    )

    total_rows: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False
    )

    successful_rows: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False
    )

    failed_rows: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    organization: Mapped["Organization"] = relationship()

    uploader: Mapped["User | None"] = relationship()

class ProductSummary(Base):
    __tablename__ = "product_summaries"

    id = Column(BigInteger, primary_key=True, index=True)

    product_id = Column(
        BigInteger,
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    summary_text = Column(Text, nullable=False)

    positive_summary = Column(Text, nullable=True)

    negative_summary = Column(Text, nullable=True)

    review_count = Column(Integer, nullable=False, default=0)

    window_days = Column(Integer, nullable=False, default=90)

    model_version = Column(
        String(100),
        nullable=False,
    )

    generated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "product_id",
            "model_version",
            "window_days",
            name="uq_product_summary_version_window",
        ),
        Index(
            "ix_product_summaries_product_generated",
            "product_id",
            "generated_at",
        ),
    )

class ProductIssue(Base):
    __tablename__ = "product_issues"

    id = Column(BigInteger, primary_key=True, index=True)

    product_id = Column(
        BigInteger,
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    issue_key = Column(
        String(100),
        nullable=False,
    )

    issue_name = Column(
        String(150),
        nullable=False,
    )

    description = Column(
        Text,
        nullable=True,
    )

    review_count = Column(
        Integer,
        nullable=False,
        default=0,
    )

    negative_review_count = Column(
        Integer,
        nullable=False,
        default=0,
    )

    severity = Column(
        String(20),
        nullable=False,
    )

    example_reviews = Column(
        JSONB,
        nullable=False,
        default=list,
    )

    window_days = Column(
        Integer,
        nullable=False,
        default=90,
    )

    model_version = Column(
        String(100),
        nullable=False,
    )

    detected_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "product_id",
            "issue_key",
            "model_version",
            "window_days",
            name="uq_product_issue_version_window",
        ),
        Index(
            "ix_product_issues_product_severity",
            "product_id",
            "severity",
        ),
    )