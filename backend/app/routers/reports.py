import csv
import io
import json
from datetime import datetime, timezone
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.authorization import require_organization_membership
from app.dependencies import get_db, require_role
from app.models import Product, Review, ReviewAnalysis, ReviewAspect, ProductSummary, ProductIssue, User

router = APIRouter(prefix="/reports", tags=["Report Export"])
SENTIMENT_VERSION = "nlptown/bert-base-multilingual-uncased-sentiment"
RISK_VERSION = "reviewguard-suspicion-v1"
ASPECT_VERSION = "reviewguard-absa-v1"


def _csv_safe(value):
    """Prevent spreadsheet formula execution when untrusted text is opened in Excel."""
    if not isinstance(value, str):
        return value
    stripped = value.lstrip()
    if stripped.startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def _report_data(db: Session, product: Product) -> dict:
    reviews = db.scalars(select(Review).where(Review.product_id == product.id).order_by(Review.created_at.desc()).limit(5000)).all()
    rows = []
    for review in reviews:
        analyses = db.scalars(select(ReviewAnalysis).where(
            ReviewAnalysis.review_id == review.id,
            ReviewAnalysis.analysis_status == "completed",
        )).all()
        sentiment = next((a for a in analyses if a.model_version == SENTIMENT_VERSION), None)
        risk = next((a for a in analyses if a.model_version == RISK_VERSION), None)
        aspect_analysis = next((a for a in analyses if a.model_version == ASPECT_VERSION), None)
        aspects = db.scalars(select(ReviewAspect).where(ReviewAspect.analysis_id == aspect_analysis.id)).all() if aspect_analysis else []
        rows.append({
            "review_id": review.id, "title": review.title, "content": review.content,
            "rating": review.rating, "source": review.source,
            "review_date": review.review_date.isoformat() if review.review_date else None,
            "created_at": review.created_at.isoformat() if review.created_at else None,
            "sentiment": sentiment.sentiment if sentiment else None,
            "sentiment_confidence": float(sentiment.confidence) if sentiment and sentiment.confidence is not None else None,
            "risk_score": risk.risk_score if risk else None,
            "risk_level": risk.risk_level if risk else None,
            "aspects": [{"aspect": a.aspect, "sentiment": a.sentiment,
                         "confidence": float(a.confidence) if a.confidence is not None else None} for a in aspects],
        })
    summary = db.scalar(select(ProductSummary).where(ProductSummary.product_id == product.id,
        ProductSummary.window_days == 90).order_by(ProductSummary.generated_at.desc()).limit(1))
    issues = db.scalars(select(ProductIssue).where(ProductIssue.product_id == product.id,
        ProductIssue.window_days == 90).order_by(ProductIssue.negative_review_count.desc()).limit(100)).all()
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "product": {"id": product.id, "name": product.name, "brand": product.brand,
                    "category": product.category, "sku": product.sku},
        "review_count_included": len(rows), "review_limit": 5000,
        "summaries": ({"overall": summary.summary_text, "positive": summary.positive_summary,
                       "negative": summary.negative_summary,
                       "generated_at": summary.generated_at.isoformat() if summary.generated_at else None}
                      if summary else None),
        "issues": [{"name": i.issue_name, "review_count": i.review_count,
                    "negative_review_count": i.negative_review_count, "severity": i.severity} for i in issues],
        "reviews": rows,
        "limitations": ["At most 5,000 most recent reviews are included.",
                        "Missing analysis is represented as null and is not inferred.",
                        "Summaries and issue detections may be stale; check insight freshness."],
    }


@router.get("/products/{product_id}")
def export_product_report(
    product_id: int,
    organization_id: int = Query(gt=0),
    format: str = Query(default="csv", pattern="^(csv|json|pdf)$"),
    db: Session = Depends(get_db),
    user: User = Depends(require_role("business")),
):
    require_organization_membership(db, user, organization_id)
    product = db.scalar(select(Product).where(Product.id == product_id, Product.organization_id == organization_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found.")
    data = _report_data(db, product)
    safe_name = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in product.name).strip("_") or f"product-{product.id}"
    if format == "json":
        payload = json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")
        return Response(payload, media_type="application/json; charset=utf-8",
                        headers={"Content-Disposition": f'attachment; filename="{safe_name}-review-report.json"'})
    if format == "csv":
        output = io.StringIO(newline="")
        writer = csv.DictWriter(output, fieldnames=["review_id", "title", "content", "rating", "source", "review_date", "created_at", "sentiment", "sentiment_confidence", "risk_score", "risk_level", "aspects"])
        writer.writeheader()
        for row in data["reviews"]:
            flat = {key: _csv_safe(value) for key, value in row.items()}
            flat["aspects"] = _csv_safe(json.dumps(row["aspects"], ensure_ascii=False))
            writer.writerow(flat)
        content = "\ufeff" + output.getvalue()
        return Response(content, media_type="text/csv; charset=utf-8",
                        headers={"Content-Disposition": f'attachment; filename="{safe_name}-reviews.csv"'})
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib.units import mm
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        import os
    except ImportError as exc:
        raise HTTPException(status_code=503, detail="PDF export dependency is unavailable. Rebuild the backend image.") from exc
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    buffer = io.BytesIO()
    styles = getSampleStyleSheet()
    if os.path.exists(font_path):
        pdfmetrics.registerFont(TTFont("DejaVu", font_path))
        styles["Normal"].fontName = "DejaVu"
        styles["BodyText"].fontName = "DejaVu"
        styles["Title"].fontName = "DejaVu"
        styles["Heading2"].fontName = "DejaVu"
        styles["Italic"].fontName = "DejaVu"
    doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), rightMargin=14*mm, leftMargin=14*mm, topMargin=14*mm, bottomMargin=14*mm)
    story = [Paragraph("ReviewGuard AI - Product Review Report", styles["Title"]),
             Paragraph(escape(product.name), styles["Heading2"]),
             Paragraph(f"Generated: {data['generated_at']} | Reviews included: {data['review_count_included']}", styles["Normal"]), Spacer(1, 8)]
    if data["summaries"]:
        story += [Paragraph("Review summaries", styles["Heading2"]),
                  Paragraph("Overall: " + escape(data["summaries"]["overall"] or "Not available"), styles["BodyText"]),
                  Paragraph("Positive: " + escape(data["summaries"]["positive"] or "Not available"), styles["BodyText"]),
                  Paragraph("Negative: " + escape(data["summaries"]["negative"] or "Not available"), styles["BodyText"]), Spacer(1, 6)]
    table_data = [["Review ID", "Rating", "Sentiment", "Risk", "Review"]]
    for row in data["reviews"][:100]:
        snippet = escape((row["content"] or "")[:220])
        table_data.append([str(row["review_id"]), str(row["rating"]), row["sentiment"] or "Pending", row["risk_level"] or "Pending", Paragraph(snippet, styles["BodyText"])])
    table = Table(table_data, colWidths=[22*mm, 15*mm, 25*mm, 20*mm, 180*mm], repeatRows=1)
    table.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#e8eaf6")),
                               ("GRID", (0,0), (-1,-1), 0.25, colors.HexColor("#cbd5e1")),
                               ("VALIGN", (0,0), (-1,-1), "TOP"), ("FONTSIZE", (0,0), (-1,-1), 7),
                               ("LEFTPADDING", (0,0), (-1,-1), 5), ("RIGHTPADDING", (0,0), (-1,-1), 5)]))
    story += [Paragraph("Recent reviews (maximum 100 shown in PDF)", styles["Heading2"]), table]
    story.append(Spacer(1, 8))
    story.append(Paragraph("Limitations: " + escape(" ".join(data["limitations"])), styles["Italic"]))
    doc.build(story)
    return Response(buffer.getvalue(), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{safe_name}-review-report.pdf"'})
