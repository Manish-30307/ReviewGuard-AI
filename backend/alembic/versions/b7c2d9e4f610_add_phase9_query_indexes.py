"""Add composite indexes used by comparison and reporting queries.

Revision ID: b7c2d9e4f610
Revises: a4b8c7d2e910
Create Date: 2026-12-24
"""
from alembic import op

revision = "b7c2d9e4f610"
down_revision = "a4b8c7d2e910"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_review_analyses_model_status_review", "review_analyses",
                    ["model_version", "analysis_status", "review_id"], unique=False)
    op.create_index("ix_review_aspects_aspect_sentiment_analysis", "review_aspects",
                    ["aspect", "sentiment", "analysis_id"], unique=False)
    op.create_index("ix_reviews_product_created", "reviews",
                    ["product_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_reviews_product_created", table_name="reviews")
    op.drop_index("ix_review_aspects_aspect_sentiment_analysis", table_name="review_aspects")
    op.drop_index("ix_review_analyses_model_status_review", table_name="review_analyses")
