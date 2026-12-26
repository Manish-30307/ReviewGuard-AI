"""allow nullable uploader for legacy CSV imports

Revision ID: 9a1f9b8d6c21
Revises: 145c9114b441
Create Date: 2026-12-24 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "9a1f9b8d6c21"
down_revision: Union[str, Sequence[str], None] = "145c9114b441"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "csv_imports",
        "uploaded_by",
        existing_type=sa.BigInteger(),
        existing_nullable=False,
        nullable=True,
    )


def downgrade() -> None:
    # Existing legacy rows may contain NULL. A safe downgrade must fail
    # until every such row has been assigned a valid user.
    op.alter_column(
        "csv_imports",
        "uploaded_by",
        existing_type=sa.BigInteger(),
        nullable=False,
    )
