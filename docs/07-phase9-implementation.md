# Phase 9 implementation: work through 9.7

This update implements the current Phase 9 scope without changing the original 10-phase roadmap.

## 9.1 Authentication and authorization

- `POST /api/v1/auth/register`: customer or business registration.
- `POST /api/v1/auth/login`: JSON credentials, JWT bearer access token.
- `GET /api/v1/auth/me`: authenticated profile.
- `PATCH /api/v1/auth/me`: update full name and/or change password after verifying the current password.
- `POST /api/v1/auth/logout`: stateless-token logout acknowledgement; the frontend discards the access token.
- Passwords use Argon2 through `pwdlib[argon2]`.
- Access tokens expire after 30 minutes.
- Business registration creates an organization and owner membership in one database transaction.
- Business routes check organization membership in the backend. Organization IDs supplied by clients are never treated as proof of access.
- Organization owners can add existing business accounts as members and remove members.

The frontend currently stores the short-lived bearer token in localStorage for this development architecture. For a hardened production deployment, prefer an HttpOnly Secure cookie or a backend-for-frontend session, add refresh-token rotation/revocation, and configure rate limiting and email verification.

### Legacy organization data

Organizations created before authentication have no membership row. They are not automatically exposed to newly registered users. After creating a business account, an administrator can assign ownership to an existing unowned organization using:

```bash
python scripts/assign_legacy_organization_owner.py --email owner@example.com --organization-id 1
```

Run this from `/app` inside the backend container. The script refuses to take over an organization that already has an owner.

## 9.2 Customer workflows

- Customer registration/login.
- Public active-product catalogue and search.
- Product detail, public reviews, generated summary and issue list.
- Customer review submission.
- Customer review history, edit and delete.
- Public product sentiment aggregates at `GET /api/v1/products/{product_id}/sentiment-summary`.
- One review per customer per product is enforced by the API.

## 9.3 Business workflows

- Authenticated organization listing and creation.
- Organization-scoped product and review management.
- Business manual review entry and CSV upload.
- Team member listing, adding an existing business account and removal by owner.
- Business AI workbench for batch analysis and insight refresh.

## 9.4 Aspect-level sentiment

- `POST /api/v1/analysis/aspects/reviews/{review_id}?organization_id=...`
- `POST /api/v1/analysis/aspects/batch?organization_id=...`
- `GET /api/v1/analysis/aspects/products/{product_id}?organization_id=...`

Aspect terms are identified using an explicit, versioned aspect vocabulary. The existing multilingual sentiment classifier predicts sentiment on the sentence(s) containing each aspect. Results are stored in `review_analyses` using model version `reviewguard-absa-v1` and in `review_aspects`.

This is aspect-term extraction plus sentence-level sentiment inference, not a separately fine-tuned end-to-end ABSA model. Its aspect vocabulary and performance must be evaluated on a labelled dataset before production claims are made.

## 9.5 Automatic review analysis

New customer/business manual reviews and CSV-imported reviews receive visible pending records for:
- `nlptown/bert-base-multilingual-uncased-sentiment`
- `reviewguard-suspicion-v1`
- `reviewguard-absa-v1`

FastAPI background tasks process these records after the review transaction commits. A failure in one model is logged and persisted as `failed` without rolling back the review import. Existing batch endpoints remain available for older reviews.

FastAPI in-process background tasks are not a durable distributed queue. If a container stops during a task, an administrator can rerun the corresponding batch endpoint. Durable retrying is a production-hardening item, not implemented in this phase scope.

## 9.6 Product insight refresh and consistency

- `POST /api/v1/analysis/products/{product_id}/generate` regenerates overall, positive and negative summaries and product issues.
- `GET /api/v1/analysis/products/{product_id}/freshness?organization_id=...` reports whether saved product insights predate the latest review.
- CSV batch imports queue product insight refresh after per-review analysis when a product has at least five stored reviews; smaller datasets can be refreshed manually from the AI Insights workbench.
- Individual new reviews are analysed automatically; the freshness endpoint indicates that product-level summaries/issues need refreshing.

Summary model: `sshleifer/distilbart-cnn-12-6`.
Issue detector: existing rule/lexicon detector `reviewguard-aspect-v1`.

## 9.7 Product review Q&A

- `POST /api/v1/products/{product_id}/qa`
- Request: `{"question":"What do customers say about the battery?","limit":5}`
- The endpoint retrieves matching reviews for the active product, attempts extractive question answering with `deepset/roberta-base-squad2`, and returns review evidence and limitations.
- If the QA checkpoint is unavailable or cannot find a confident answer span, it falls back to an evidence-retrieval response. The response never presents unsupported claims as facts.

This is extractive review-grounded Q&A, not an open-domain generative chatbot.

## Database migrations

The new migration head is `a4b8c7d2e910`:
1. `9a1f9b8d6c21`: makes legacy CSV `uploaded_by` nullable (new authenticated imports always save the current user ID).
2. `a4b8c7d2e910`: adds `positive_summary` and `negative_summary` to `product_summaries`.

Apply with `alembic upgrade head`. Do not delete the PostgreSQL volume.

## Required environment/dependencies

New backend dependencies:
- `pwdlib[argon2]`
- `PyJWT`
- `email-validator`

The QA checkpoint is downloaded from Hugging Face on first use and cached in the existing `huggingface_cache` Docker volume.
