# Phase 9 remaining implementation: 9.8–9.12

This package completes the remaining Phase 9 scope without changing the original 10-phase roadmap.

## 9.8 Product comparison

- Business users compare 2–4 active products from an organization they belong to.
- The comparison includes review volume, average rating, analysis coverage, positive/neutral/negative distribution, risk counts, aspect sentiment, top detected issues, and cached product summaries.
- Customer/public callers may compare active products without `organization_id`; business callers are constrained to their memberships. Supplying `organization_id` requires a business membership.
- Missing analyses remain absent/null. They are not counted as neutral. Aspect coverage is not inferred from overall sentiment.
- API: `GET /api/v1/products/compare?product_ids=1&product_ids=2&organization_id=1`.
- Frontend route: `/comparison`.

## 9.9 Report export

- Business-only, organization-scoped export: `GET /api/v1/reports/products/{product_id}?organization_id=1&format=csv|json|pdf`.
- CSV/JSON include up to 5,000 most recent review records, available sentiment/risk/aspect results, summary and issue data.
- PDF includes product metadata, summaries and up to 100 recent review rows to keep the document readable.
- Frontend route: `/reports`.
- Exported files may contain review text and must be handled as confidential business data.

## 9.10 Backend, frontend and AI testing

- Backend pytest coverage checks comparison calculations, auth-token behavior, route registration, AI preprocessing/class mapping, risk thresholds and CSV formula-injection protection.
- Run inside backend: `pytest -q`.
- Frontend pure-logic tests use Node's built-in test runner; no extra npm dependency is needed. Run: `cd frontend && npm test`.
- AI sentiment evaluation uses a labelled CSV (`text`, `expected_sentiment`) and reports accuracy, macro-F1, per-class precision/recall/F1 and a confusion matrix. Run inside backend: `python scripts/evaluate_sentiment_model.py sample_sentiment_eval.csv --output sentiment-evaluation.json`.
- The included CSV is only a smoke-test example, not a statistically valid evaluation set. Use a representative, human-labelled dataset before making model-quality claims.

## 9.11 End-to-end testing

- The live API workflow script covers business registration, token-authenticated profile access, product creation, comparison and CSV/JSON/PDF exports.
- Run only against a disposable/test database: `python scripts/e2e_phase9_workflow.py` (set `REVIEWGUARD_BASE_URL` and `REVIEWGUARD_E2E_PASSWORD` as needed).
- It creates a test account, organization and two products. It intentionally does not submit reviews, so it does not download or run large AI models.
- This is backend API end-to-end coverage. A browser-based Playwright suite is not included in this package; verify the new UI flows manually in the browser as part of release acceptance.

## 9.12 Security and performance optimization

- Comparison authorization is membership-scoped for business accounts; report export is business-only and organization-scoped.
- CSV export neutralizes spreadsheet formula prefixes; PDF text is HTML-escaped before rendering; exports are attachment responses.
- Added composite indexes for model/status/review lookups, aspect/sentiment aggregation and product review chronology. Run the migration automatically on backend startup (`alembic upgrade head`).
- Comparison accepts only 2–4 unique products. Report exports cap data at 5,000 recent reviews and PDF output at 100 review rows.
- `python scripts/phase9_smoke_check.py` checks live, ready and OpenAPI endpoints. `python scripts/benchmark_phase9.py --iterations 20` records median and p95 latency for lightweight health/schema endpoints; it is a smoke benchmark, not a load test.
- For real datasets, inspect PostgreSQL query plans with `EXPLAIN (ANALYZE, BUFFERS)` before adding further indexes.
- Keep secrets in `.env`; never commit `.env`. Keep database backups and do not delete the PostgreSQL Docker volume.
- JWT localStorage, lack of refresh-token revocation, lack of rate limiting, and in-process background jobs remain known hardening items before production deployment.

## Validation commands

```bash
docker compose exec backend pytest -q
cd frontend && npm test && npm run build
# Run only against a disposable/test database:
docker compose exec backend python scripts/e2e_phase9_workflow.py
docker compose exec backend python scripts/phase9_smoke_check.py
docker compose exec backend python scripts/benchmark_phase9.py --iterations 20
docker compose exec backend alembic current
docker compose exec backend alembic heads
```

The new Alembic head is `b7c2d9e4f610`.
