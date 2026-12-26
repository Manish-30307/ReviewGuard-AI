"""add positive and negative product summaries

Revision ID: a4b8c7d2e910
Revises: 9a1f9b8d6c21
Create Date: 2026-12-24 00:30:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "a4b8c7d2e910"
down_revision: Union[str, Sequence[str], None] = "9a1f9b8d6c21"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("product_summaries", sa.Column("positive_summary", sa.Text(), nullable=True))
    op.add_column("product_summaries", sa.Column("negative_summary", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("product_summaries", "negative_summary")
    op.drop_column("product_summaries", "positive_summary")
