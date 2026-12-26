import csv
import io
import os
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_db, require_role
from app.models import Organization, Product, Review, CSVImport, User
from app.services.analysis_pipeline import add_pending_analysis_records, process_import_batch

router = APIRouter(prefix="/imports", tags=["CSV Imports"])
MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_ROWS = 10000
REQUIRED_COLUMNS = {"product_id", "content", "rating"}
ALLOWED_COLUMNS = REQUIRED_COLUMNS | {
    "title", "external_review_id", "reviewer_identifier", "review_date"
}

PRODUCT_REQUIRED_COLUMNS = {"name"}

PRODUCT_ALLOWED_COLUMNS = {
    "name",
    "description",
    "category",
    "brand",
    "sku",
    "image_url",
}


def parse_review_date(value: str | None):
    if not value or not value.strip():
        return None
    try:
        return datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("review_date must use ISO date or datetime format.") from exc


@router.post("/reviews/csv")
async def import_reviews_csv(
    background_tasks: BackgroundTasks,
    organization_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise HTTPException(status_code=404, detail="Organization not found.")
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file.")
    content = await file.read(MAX_FILE_SIZE + 1)
    await file.close()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="CSV file cannot exceed 10 MB.")
    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="CSV must use UTF-8 encoding.") from exc

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV file is empty or has no header row.")
    reader.fieldnames = [name.strip().lower() for name in reader.fieldnames]
    if len(reader.fieldnames) != len(set(reader.fieldnames)):
        raise HTTPException(status_code=400, detail="CSV contains duplicate column names.")
    missing = REQUIRED_COLUMNS - set(reader.fieldnames)
    if missing:
        raise HTTPException(status_code=400, detail="Missing required columns: " + ", ".join(sorted(missing)))
    # Unknown columns are ignored, allowing source datasets to contain metadata.
    rows = list(reader)
    if len(rows) > MAX_ROWS:
        raise HTTPException(status_code=413, detail=f"CSV cannot contain more than {MAX_ROWS} data rows per import.")

    safe_filename = os.path.basename(file.filename).replace("\x00", "")[:255] or "reviews.csv"
    import_record = CSVImport(
        organization_id=organization_id,
        uploaded_by=user.id,
        filename=safe_filename,
        status="processing",
        total_rows=len(rows),
        successful_rows=0,
        failed_rows=0,
    )
    db.add(import_record)
    db.commit()
    db.refresh(import_record)

    successful = 0
    failed = 0
    errors = []
    created_review_ids = []

    for row_number, row in enumerate(rows, start=2):
        try:
            normalized = {str(k).strip().lower(): (v or "").strip() for k, v in row.items() if k is not None}
            product_id = int(normalized.get("product_id", ""))
            rating = int(normalized.get("rating", ""))
            review_text = normalized.get("content", "")
            if not review_text:
                raise ValueError("Review content cannot be empty.")
            if rating < 1 or rating > 5:
                raise ValueError("Rating must be between 1 and 5.")
            product = db.scalar(select(Product).where(
                Product.id == product_id,
                Product.organization_id == organization_id,
                Product.status == "active",
            ))
            if product is None:
                raise ValueError(f"Product {product_id} does not exist or is not active in this organization.")
            external_id = normalized.get("external_review_id") or None
            if external_id and db.scalar(select(Review.id).where(
                Review.product_id == product_id,
                Review.source == "csv_upload",
                Review.external_review_id == external_id,
            )):
                raise ValueError("Duplicate external_review_id for this product.")
            review = Review(
                product_id=product_id,
                submitted_by=None,
                organization_id=organization_id,
                source="csv_upload",
                external_review_id=external_id,
                reviewer_identifier=normalized.get("reviewer_identifier") or None,
                title=normalized.get("title") or None,
                content=review_text,
                rating=rating,
                review_date=parse_review_date(normalized.get("review_date")),
            )
            with db.begin_nested():
                db.add(review)
                db.flush()
                add_pending_analysis_records(db, review)
            created_review_ids.append(review.id)
            successful += 1
        except (ValueError, TypeError, IntegrityError) as exc:
            failed += 1
            errors.append({"row": row_number, "error": str(exc)[:500]})

    import_record.status = "completed"
    import_record.successful_rows = successful
    import_record.failed_rows = failed
    db.commit()
    db.refresh(import_record)

    # Analysis is queued after the import transaction commits. Import success is
    # not rolled back if a model is temporarily unavailable.
    if created_review_ids:
        background_tasks.add_task(process_import_batch, created_review_ids)

    return {
        "import_id": import_record.id,
        "filename": import_record.filename,
        "status": import_record.status,
        "total_rows": import_record.total_rows,
        "successful_rows": successful,
        "failed_rows": failed,
        "analysis_queued": len(created_review_ids),
        "errors": errors,
    }


@router.get("/{import_id}")
def get_import_status(
    import_id: int,
    organization_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    import_record = db.scalar(select(CSVImport).where(
        CSVImport.id == import_id,
        CSVImport.organization_id == organization_id,
    ))
    if import_record is None:
        raise HTTPException(status_code=404, detail="CSV import not found.")
    return {
        "import_id": import_record.id,
        "filename": import_record.filename,
        "status": import_record.status,
        "total_rows": import_record.total_rows,
        "successful_rows": import_record.successful_rows,
        "failed_rows": import_record.failed_rows,
        "created_at": import_record.created_at,
    }

@router.post("/products/csv")
async def import_products_csv(
    organization_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    # 1. Verify organization access
    require_organization_membership(db, user, organization_id)

    organization = db.get(Organization, organization_id)

    if organization is None:
        raise HTTPException(
            status_code=404,
            detail="Organization not found.",
        )

    # 2. Validate file
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)
    await file.close()

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="CSV file cannot exceed 10 MB.",
        )

    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=400,
            detail="CSV must use UTF-8 encoding.",
        ) from exc

    # 3. Read CSV
    reader = csv.DictReader(io.StringIO(decoded))

    if not reader.fieldnames:
        raise HTTPException(
            status_code=400,
            detail="CSV file is empty or has no header row.",
        )

    reader.fieldnames = [
        name.strip().lower() if name else ""
        for name in reader.fieldnames
    ]

    if len(reader.fieldnames) != len(set(reader.fieldnames)):
        raise HTTPException(
            status_code=400,
            detail="CSV contains duplicate column names.",
        )

    missing_columns = PRODUCT_REQUIRED_COLUMNS - set(reader.fieldnames)

    if missing_columns:
        raise HTTPException(
            status_code=400,
            detail=(
                "Missing required columns: "
                + ", ".join(sorted(missing_columns))
            ),
        )

    rows = list(reader)

    if len(rows) > MAX_ROWS:
        raise HTTPException(
            status_code=413,
            detail=f"CSV cannot contain more than {MAX_ROWS} rows.",
        )

    # 4. Create import history record
    safe_filename = (
        os.path.basename(file.filename)
        .replace("\x00", "")[:255]
        or "products.csv"
    )

    import_record = CSVImport(
        organization_id=organization_id,
        uploaded_by=user.id,
        filename=safe_filename,
        status="processing",
        total_rows=len(rows),
        successful_rows=0,
        failed_rows=0,
    )

    db.add(import_record)
    db.commit()
    db.refresh(import_record)

    # 5. Get existing SKUs for this organization
    existing_skus = db.scalars(
        select(Product.sku).where(
            Product.organization_id == organization_id,
            Product.sku.is_not(None),
        )
    ).all()

    existing_skus = {
        sku.strip().casefold()
        for sku in existing_skus
        if sku and sku.strip()
    }

    imported_skus = set()

    successful = 0
    failed = 0
    errors = []

    # 6. Process each row independently
    for row_number, row in enumerate(rows, start=2):
        try:
            if None in row:
                raise ValueError(
                    "Row contains more values than the CSV header."
                )

            normalized = {
                str(key).strip().lower(): (value or "").strip()
                for key, value in row.items()
                if key is not None
            }

            # Ignore unknown columns
            normalized = {
                key: value
                for key, value in normalized.items()
                if key in PRODUCT_ALLOWED_COLUMNS
            }

            name = normalized.get("name", "")

            if len(name) < 2:
                raise ValueError(
                    "Product name must contain at least 2 characters."
                )

            if len(name) > 200:
                raise ValueError(
                    "Product name cannot exceed 200 characters."
                )

            description = normalized.get("description") or None
            category = normalized.get("category") or None
            brand = normalized.get("brand") or None
            sku = normalized.get("sku") or None
            image_url = normalized.get("image_url") or None

            if category and len(category) > 100:
                raise ValueError(
                    "Category cannot exceed 100 characters."
                )

            if brand and len(brand) > 100:
                raise ValueError(
                    "Brand cannot exceed 100 characters."
                )

            if sku and len(sku) > 100:
                raise ValueError(
                    "SKU cannot exceed 100 characters."
                )

            if image_url and len(image_url) > 2048:
                raise ValueError(
                    "Image URL cannot exceed 2048 characters."
                )

            # 7. Check duplicate SKU
            if sku:
                normalized_sku = sku.casefold()

                if normalized_sku in existing_skus:
                    raise ValueError(
                        f"SKU '{sku}' already exists in this organization."
                    )

                if normalized_sku in imported_skus:
                    raise ValueError(
                        f"SKU '{sku}' is duplicated in this CSV file."
                    )

            # 8. Insert product using a savepoint
            product = Product(
                organization_id=organization_id,
                name=name,
                description=description,
                category=category,
                brand=brand,
                sku=sku,
                image_url=image_url,
                status="active",
            )

            with db.begin_nested():
                db.add(product)
                db.flush()

            successful += 1

            if sku:
                imported_skus.add(sku.casefold())

        except (ValueError, TypeError, IntegrityError) as exc:
            failed += 1

            errors.append({
                "row": row_number,
                "error": str(exc)[:500],
            })

    # 9. Update import history
    import_record.status = "completed"
    import_record.successful_rows = successful
    import_record.failed_rows = failed

    db.commit()
    db.refresh(import_record)

    # 10. Return import results
    return {
        "import_id": import_record.id,
        "filename": import_record.filename,
        "status": import_record.status,
        "total_rows": import_record.total_rows,
        "successful_rows": successful,
        "failed_rows": failed,
        "errors": errors,
    }