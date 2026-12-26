"""
Create 12 sample products and 120 sample reviews for ReviewGuard AI.

Usage:
    python scripts/seed_sample_data.py

    python scripts/seed_sample_data.py --organization-id 1

    python scripts/seed_sample_data.py --organization-id 1 --skip-analysis

The script is idempotent:
- It does not duplicate sample products.
- It does not duplicate sample reviews.
- It does not modify existing customer reviews.
"""

import argparse
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Make the backend directory importable when this script is run directly.
BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Organization, Product, Review


PRODUCTS = [
    {
        "name": "Nova X Pro Smartphone",
        "description": "A premium smartphone with a high-resolution display and advanced camera.",
        "category": "Electronics",
        "brand": "NovaTech",
        "sku": "RG-DEMO-PHONE-001",
        "positive": "camera clarity and display quality",
        "negative": "battery life and charging speed",
        "neutral": "overall performance and everyday usability",
    },
    {
        "name": "Pulse Wireless Earbuds",
        "description": "Wireless earbuds designed for music, calls and everyday listening.",
        "category": "Audio",
        "brand": "SoundPeak",
        "sku": "RG-DEMO-AUDIO-002",
        "positive": "sound clarity and comfortable fit",
        "negative": "battery backup and microphone quality",
        "neutral": "connection stability and everyday convenience",
    },
    {
        "name": "ProBook 14 Laptop",
        "description": "A lightweight laptop for productivity, study and everyday computing.",
        "category": "Computers",
        "brand": "ByteWorks",
        "sku": "RG-DEMO-LAPTOP-003",
        "positive": "processing performance and keyboard comfort",
        "negative": "battery backup and fan noise",
        "neutral": "screen quality and general usability",
    },
    {
        "name": "ActiveFit Smartwatch",
        "description": "A smartwatch with activity tracking, notifications and health features.",
        "category": "Wearables",
        "brand": "MoveTech",
        "sku": "RG-DEMO-WATCH-004",
        "positive": "fitness tracking and screen readability",
        "negative": "battery life and notification reliability",
        "neutral": "menu navigation and daily comfort",
    },
    {
        "name": "BlendPro Mixer",
        "description": "A kitchen mixer designed for smoothies, sauces and daily food preparation.",
        "category": "Home Appliances",
        "brand": "KitchenMate",
        "sku": "RG-DEMO-MIXER-005",
        "positive": "blending performance and ease of cleaning",
        "negative": "motor noise and jar durability",
        "neutral": "capacity and general kitchen convenience",
    },
    {
        "name": "BrewEase Coffee Maker",
        "description": "A compact coffee maker for convenient home and office use.",
        "category": "Home Appliances",
        "brand": "DailyBrew",
        "sku": "RG-DEMO-COFFEE-006",
        "positive": "coffee taste and simple operation",
        "negative": "brewing consistency and cleaning difficulty",
        "neutral": "brewing time and overall convenience",
    },
    {
        "name": "Stride Running Shoes",
        "description": "Lightweight running shoes designed for walking, training and daily exercise.",
        "category": "Footwear",
        "brand": "SportPro",
        "sku": "RG-DEMO-SHOES-007",
        "positive": "cushioning and comfortable fit",
        "negative": "sole durability and grip",
        "neutral": "weight and general running comfort",
    },
    {
        "name": "Urban Travel Backpack",
        "description": "A practical backpack with storage compartments for travel and everyday use.",
        "category": "Accessories",
        "brand": "CarryCraft",
        "sku": "RG-DEMO-BAG-008",
        "positive": "storage capacity and comfortable straps",
        "negative": "zipper quality and stitching durability",
        "neutral": "compartment layout and everyday convenience",
    },
    {
        "name": "ErgoFlex Office Chair",
        "description": "An adjustable office chair designed for home and workplace use.",
        "category": "Furniture",
        "brand": "WorkSpace",
        "sku": "RG-DEMO-CHAIR-009",
        "positive": "back support and adjustable seating",
        "negative": "wheel quality and long-term comfort",
        "neutral": "assembly process and general usability",
    },
    {
        "name": "HydraSteel Water Bottle",
        "description": "A reusable insulated water bottle for work, travel and outdoor activities.",
        "category": "Lifestyle",
        "brand": "HydraLife",
        "sku": "RG-DEMO-BOTTLE-010",
        "positive": "temperature retention and leak protection",
        "negative": "lid durability and cleaning difficulty",
        "neutral": "capacity and everyday portability",
    },
    {
        "name": "DailyCare Moisturizer",
        "description": "A daily-use moisturizer designed for regular skin hydration.",
        "category": "Beauty",
        "brand": "PureGlow",
        "sku": "RG-DEMO-SKIN-011",
        "positive": "skin hydration and lightweight texture",
        "negative": "fragrance and packaging quality",
        "neutral": "absorption time and overall application",
    },
    {
        "name": "TrackMate Fitness Band",
        "description": "A fitness band for activity tracking, workout monitoring and notifications.",
        "category": "Wearables",
        "brand": "FitTrack",
        "sku": "RG-DEMO-BAND-012",
        "positive": "activity tracking and comfortable design",
        "negative": "step accuracy and battery backup",
        "neutral": "app navigation and general convenience",
    },
]


# Exactly 10 reviews per product:
# 4 positive, 3 neutral and 3 negative.
REVIEW_TEMPLATES = [
    {
        "rating": 5,
        "title": "Excellent everyday experience",
        "template": (
            "The {positive} is excellent. "
            "The product has been reliable during everyday use."
        ),
    },
    {
        "rating": 4,
        "title": "Very good product",
        "template": (
            "I am happy with the {positive}. "
            "It performs well and feels worth the price."
        ),
    },
    {
        "rating": 5,
        "title": "Impressive performance",
        "template": (
            "The {positive} makes this product convenient. "
            "I have had a very good experience so far."
        ),
    },
    {
        "rating": 4,
        "title": "Good overall quality",
        "template": (
            "Good overall experience. "
            "The {positive} has been consistently impressive."
        ),
    },
    {
        "rating": 3,
        "title": "Average experience",
        "template": (
            "The {neutral} is acceptable. "
            "It does the job, but nothing particularly stands out."
        ),
    },
    {
        "rating": 3,
        "title": "Meets basic expectations",
        "template": (
            "My experience has been average so far. "
            "The {neutral} could be a little better."
        ),
    },
    {
        "rating": 3,
        "title": "Decent but ordinary",
        "template": (
            "It meets basic expectations for regular use. "
            "The {neutral} leaves some room for improvement."
        ),
    },
    {
        "rating": 2,
        "title": "Needs improvement",
        "template": (
            "I am disappointed with the {negative}. "
            "It has not been reliable during normal use."
        ),
    },
    {
        "rating": 1,
        "title": "Poor experience",
        "template": (
            "The {negative} is frustrating and needs improvement. "
            "The overall experience has been poor."
        ),
    },
    {
        "rating": 2,
        "title": "Below expectations",
        "template": (
            "This product did not meet my expectations. "
            "The {negative} has affected my overall experience."
        ),
    },
]


def get_arguments():
    parser = argparse.ArgumentParser(
        description="Seed ReviewGuard AI with sample products and reviews."
    )

    parser.add_argument(
        "--organization-id",
        type=int,
        default=None,
        help="Existing organization ID to receive the sample products.",
    )

    parser.add_argument(
        "--skip-analysis",
        action="store_true",
        help="Insert sample data without running AI analysis.",
    )

    return parser.parse_args()


def print_organizations(db):
    organizations = db.scalars(
        select(Organization).order_by(Organization.id)
    ).all()

    if not organizations:
        print("No organizations were found in this database.")
        return

    print("\nAvailable organizations:")
    for organization in organizations:
        print(f"  ID: {organization.id} | Name: {organization.name}")

    print(
        "\nRun again with: "
        "python scripts/seed_sample_data.py --organization-id ORGANIZATION_ID"
    )


def get_or_create_product(db, organization_id, product_data):
    product = db.scalar(
        select(Product).where(
            Product.organization_id == organization_id,
            Product.sku == product_data["sku"],
        )
    )

    if product:
        if product.name != product_data["name"]:
            raise ValueError(
                f"SKU {product_data['sku']} already belongs to a different "
                f"product: {product.name}"
            )

        if product.status != "active":
            print(
                f"WARNING: Sample product {product.name} is inactive. "
                "It will not appear in the customer catalogue until activated."
            )

        return product, False

    product = Product(
        organization_id=organization_id,
        name=product_data["name"],
        description=product_data["description"],
        category=product_data["category"],
        brand=product_data["brand"],
        sku=product_data["sku"],
        image_url=None,
        status="active",
    )

    db.add(product)
    db.flush()

    return product, True


def create_sample_reviews(db, product, product_data, product_index):
    created_count = 0

    external_ids = [
        f"RG-SAMPLE-{product_data['sku']}-{index:02d}"
        for index in range(1, 11)
    ]

    existing_ids = set(
        db.scalars(
            select(Review.external_review_id).where(
                Review.product_id == product.id,
                Review.source == "sample",
                Review.external_review_id.in_(external_ids),
            )
        ).all()
    )

    now = datetime.now(timezone.utc)

    for index, template_data in enumerate(REVIEW_TEMPLATES, start=1):
        external_id = external_ids[index - 1]

        if external_id in existing_ids:
            continue

        content = template_data["template"].format(
            positive=product_data["positive"],
            negative=product_data["negative"],
            neutral=product_data["neutral"],
        )

        days_ago = ((product_index * 7) + (index * 3)) % 85 + 1

        review = Review(
            product_id=product.id,
            submitted_by=None,
            organization_id=product.organization_id,
            source="sample",
            external_review_id=external_id,
            reviewer_identifier=(
                f"sample-reviewer-{product_index:02d}-{index:02d}"
            ),
            title=template_data["title"],
            content=content,
            rating=template_data["rating"],
            review_date=now - timedelta(days=days_ago),
        )

        db.add(review)
        db.flush()

        created_count += 1

    return created_count


def main():
    args = get_arguments()
    db = SessionLocal()

    try:
        if args.organization_id is None:
            print_organizations(db)
            return

        organization = db.get(Organization, args.organization_id)

        if organization is None:
            print(
                f"ERROR: Organization ID {args.organization_id} "
                "does not exist."
            )
            sys.exit(1)

        print("\nReviewGuard AI sample data seeding")
        print("----------------------------------")
        print(f"Organization: {organization.name}")
        print(f"Organization ID: {organization.id}")
        print(f"Products configured: {len(PRODUCTS)}")
        print(f"Reviews per product: {len(REVIEW_TEMPLATES)}")
        print(
            f"Target sample reviews: "
            f"{len(PRODUCTS) * len(REVIEW_TEMPLATES)}"
        )

        created_products = 0
        reused_products = 0
        created_reviews = 0
        sample_product_ids = []

        for product_index, product_data in enumerate(PRODUCTS, start=1):
            product, was_created = get_or_create_product(
                db,
                organization.id,
                product_data,
            )

            sample_product_ids.append(product.id)

            if was_created:
                created_products += 1
            else:
                reused_products += 1

            review_count = create_sample_reviews(
                db,
                product,
                product_data,
                product_index,
            )

            created_reviews += review_count

            print(
                f"[{product_index:02d}/{len(PRODUCTS)}] "
                f"{product.name}: "
                f"{'created' if was_created else 'reused'}, "
                f"{review_count} new reviews"
            )

        # Commit sample products and reviews before AI analysis.
        db.commit()

        all_sample_review_ids = db.scalars(
            select(Review.id)
            .where(
                Review.product_id.in_(sample_product_ids),
                Review.source == "sample",
            )
            .order_by(Review.id)
        ).all()

        print("\nDatabase seeding completed.")
        print(f"New products: {created_products}")
        print(f"Existing sample products reused: {reused_products}")
        print(f"New sample reviews: {created_reviews}")
        print(f"Total sample reviews found: {len(all_sample_review_ids)}")

        if args.skip_analysis:
            print(
                "\nAI analysis skipped. "
                "Sample reviews will remain pending until analysed."
            )
            return

        if all_sample_review_ids:
            print(
                "\nRunning the existing AI analysis pipeline. "
                "This may take some time."
            )

            # This runs sentiment, suspicious-review and aspect analysis,
            # then attempts to refresh product insights.
            from app.services.analysis_pipeline import process_import_batch

            process_import_batch(all_sample_review_ids)

            print("\nAI analysis pipeline execution finished.")
            print(
                "Check the Reviews page and product insights to verify "
                "the analysis statuses."
            )

        print("\nSample data setup finished successfully.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()