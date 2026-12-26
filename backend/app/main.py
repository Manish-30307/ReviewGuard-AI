
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import engine

from app.routers import (
    auth, organizations, products, reviews, sentiment, suspicious,
    product_insights, analytics, csv_imports, aspects, product_qa, comparison, reports,
)


app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered Product Review Intelligence Platform",
    version="1.0.0",
    debug=settings.DEBUG
)


# =========================================================
# CORS
# =========================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =========================================================
# ROUTERS
# =========================================================

app.include_router(
    organizations.router,
    prefix="/api/v1"
)

app.include_router(comparison.router, prefix="/api/v1")

app.include_router(
    products.router,
    prefix="/api/v1"
)

app.include_router(
    reviews.router,
    prefix="/api/v1"
)

app.include_router(
    sentiment.router,
    prefix="/api/v1"
)

app.include_router(
    suspicious.router,
    prefix="/api/v1"
)

app.include_router(
    product_insights.router,
    prefix="/api/v1",
)

app.include_router(
    analytics.router,
    prefix="/api/v1",
)

app.include_router(
    csv_imports.router,
    prefix="/api/v1",
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(aspects.router, prefix="/api/v1")
app.include_router(product_qa.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")


# =========================================================
# ROOT
# =========================================================

@app.get("/")
def root():
    return {
        "message": "Welcome to ReviewGuard AI",
        "status": "running"
    }


# =========================================================
# HEALTH CHECKS
# =========================================================

@app.get("/api/v1/health/live")
def health_live():
    return {
        "status": "alive"
    }


@app.get("/api/v1/health/ready")
def health_ready():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "ready",
            "database": "connected"
        }

    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        ) from exc
