# ReviewGuard AI

AI-powered product review intelligence platform built with React, FastAPI, PostgreSQL and Hugging Face Transformers.

## Phase 9 scope included in this source package

This source package implements the complete Phase 9.1–9.12 scope:
- JWT authentication and Argon2 password hashing.
- Customer and business registration/login/profile flows.
- Organization membership and backend authorization.
- Customer product discovery, product reviews and review history.
- Business product/review management and organization member management.
- Aspect-level sentiment extraction and sentiment inference.
- Automatic per-review analysis after manual submission and CSV import.
- Product summary/issue refresh and freshness tracking.
- Evidence-grounded product review Q&A.

The original Phase 1–8 code is retained and integrated. Phase 9 is complete in this update. Phase 10 deployment remains separate. See `docs/08-phase9-remaining.md` for the new endpoints, tests, limits and validation commands.

## Requirements

- Docker Desktop with Docker Compose.
- A local copy of this project.
- Internet access on first image build/model download.

## Configure environment

Copy `.env.example` to `.env` and set a unique secret:

```powershell
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the generated value into `SECRET_KEY` in `.env`. Keep `.env` private and never commit it.

## Start the application

From the project root:

```powershell
docker compose up -d --build
```

The backend container runs `alembic upgrade head` before starting FastAPI. The current migration head is `b7c2d9e4f610`.

Open:
- Frontend: http://localhost:5173
- API documentation: http://localhost:8000/docs
- Backend health: http://localhost:8000/api/v1/health/ready

## First-time onboarding

1. Open the frontend and select **Create account**.
2. Register as a **Business** and provide an organization name.
3. The backend creates the business user, organization and owner membership in one transaction.
4. Add products and reviews, or upload the provided CSV sample after updating its `product_id` values to IDs belonging to your organization.
5. Newly submitted/imported reviews are queued for sentiment, suspicious-review and aspect analysis. CSV imports also queue product insight refresh for products with at least five stored reviews; smaller products can be refreshed manually from AI Insights.
6. Open **AI Insights** to inspect findings and refresh product-level summaries/issues.
7. Register a separate **Customer** account to test public product discovery, product Q&A and customer review workflows.

## Existing organizations created before authentication

Old organizations may not have an owner membership because the earlier development endpoint did not create one. Do not delete the database. After registering a business account, assign it to an existing unowned organization using this administrator-controlled command:

```powershell
docker compose exec backend python scripts/assign_legacy_organization_owner.py --email owner@example.com --organization-id 1
```

Replace the email and organization ID with actual values. The script refuses to take over an organization that already has an owner.

## Useful commands

```powershell
# Backend logs
docker compose logs --tail=100 backend

# Frontend logs
docker compose logs --tail=100 frontend

# Check migration head
docker compose exec backend alembic current

# Check migration heads
docker compose exec backend alembic heads

# Apply migrations manually
docker compose exec backend alembic upgrade head

# Restart services after source changes
docker compose restart backend frontend
```

Do not run `docker compose down -v` during normal development; it deletes the persistent PostgreSQL volume.

## Implementation notes and limitations

See [docs/07-phase9-implementation.md](docs/07-phase9-implementation.md) for API details, model versions, migration notes and limitations.

- Suspicious review detection remains heuristic/rule-based; a high-risk score is not proof of fraud.
- Aspect analysis uses aspect-term extraction plus the existing sentence-level sentiment model; it is not a separately fine-tuned ABSA model.
- Product issue detection remains the existing keyword/lexicon implementation.
- Automatic analysis uses FastAPI in-process background tasks, not a durable distributed queue. Pending/failed states are persisted; rerun batch endpoints if a process is interrupted.
- Product Q&A uses extractive QA over retrieved reviews and returns evidence. It is not an open-domain generative chatbot.
- The frontend uses short-lived bearer tokens in localStorage for this development architecture. Harden production session storage, rate limiting, email verification and token revocation before public deployment.


## Phase 9.8–9.12 additions

- Product comparison: `/comparison`
- Product report export: `/reports` (CSV, JSON, PDF)
- Backend/AI tests: `docker compose exec backend pytest -q`
- Frontend unit tests: `cd frontend && npm test`
- Labelled AI evaluation: `docker compose exec backend python scripts/evaluate_sentiment_model.py sample_sentiment_eval.csv` (sample only)
- API end-to-end workflow (test database only): `docker compose exec backend python scripts/e2e_phase9_workflow.py`
- Health/API smoke checks: `docker compose exec backend python scripts/phase9_smoke_check.py`
- Latency smoke benchmark: `docker compose exec backend python scripts/benchmark_phase9.py --iterations 20`
- New migration head: `b7c2d9e4f610`
