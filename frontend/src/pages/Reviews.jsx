import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Star,
  MessageSquareText,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Filter,
  ShieldCheck,
  Sparkles,
  CalendarDays,
  UserRound,
  Package,
  SlidersHorizontal,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const emptyForm = {
  product_id: "",
  title: "",
  content: "",
  rating: "5",
  reviewer_identifier: "",
};
const PAGE_SIZE = 10;

function getErrorMessage(error, fallback) {
  return error?.response?.data?.detail || fallback;
}
function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
function sourceLabel(source) {
  const labels = {
    sample: "Sample data",
    user_submitted: "Customer submitted",
    csv_upload: "CSV upload",
  };

  return labels[source] || "Unknown source";
}

function Stars({ rating }) {
  return (
    <span className="rg-stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={14}
          fill={value <= rating ? "currentColor" : "none"}
          className={value <= rating ? "is-filled" : ""}
        />
      ))}
    </span>
  );
}

function AnalysisPill({ label, analysis, type }) {
  const status = analysis?.status || "not_started";
  const value =
    type === "sentiment"
      ? analysis?.sentiment
      : type === "risk"
        ? analysis?.risk_level
        : null;
  const score =
    type === "risk" && analysis?.risk_score != null
      ? ` · ${analysis.risk_score}/100`
      : "";
  const display =
    status === "completed" && value ? value : status.replaceAll("_", " ");
  return (
    <span
      className={`rg-analysis-pill ${status === "completed" ? `is-${type}` : status === "pending" ? "is-pending" : status === "failed" ? "is-failed" : "is-idle"}`}
    >
      <i />
      {label}
      <b>
        {display}
        {score}
      </b>
    </span>
  );
}

function ReviewModal({ open, review, products, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editing = Boolean(review);

  useEffect(() => {
    if (!open) return;
    setForm(
      review
        ? {
            product_id: String(review.product_id),
            title: review.title || "",
            content: review.content || "",
            rating: String(review.rating),
            reviewer_identifier: review.reviewer_identifier || "",
          }
        : {
            ...emptyForm,
            product_id: products[0]?.id ? String(products[0].id) : "",
          },
    );
    setError("");
  }, [open, review, products]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSaved({
        title: form.title.trim() || null,
        content: form.content.trim(),
        rating: Number(form.rating),
        reviewer_identifier: form.reviewer_identifier.trim() || null,
        ...(!editing
          ? { product_id: Number(form.product_id), source: "user_submitted" }
          : {}),
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save this review."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="rg-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) =>
            event.target === event.currentTarget && !saving && onClose()
          }
        >
          <motion.section
            className="rg-modal rg-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-title"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
          >
            <div className="rg-modal-head">
              <div className="rg-modal-title-wrap">
                <span className="rg-modal-icon rg-review-modal-icon">
                  <MessageSquareText size={19} />
                </span>
                <div>
                  <h2 id="review-modal-title">
                    {editing ? "Edit review" : "Add a review"}
                  </h2>
                  <p>
                    {editing
                      ? "Update the review details. Analysis will be refreshed after saving."
                      : "Record customer feedback for one of your active products."}
                  </p>
                </div>
              </div>
              <button
                className="rg-icon-button"
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="rg-modal-form">
              {error && (
                <div className="rg-alert rg-alert-error">
                  <AlertCircle size={17} />
                  {error}
                </div>
              )}
              <div className="rg-form-grid">
                {!editing && (
                  <label className="rg-field rg-field-full">
                    <span>
                      Product <b>*</b>
                    </span>
                    <select
                      className="rg-input"
                      required
                      value={form.product_id}
                      onChange={(e) => update("product_id", e.target.value)}
                    >
                      <option value="">Select an active product</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="rg-field rg-field-full">
                  <span>Review title</span>
                  <input
                    className="rg-input"
                    maxLength={255}
                    value={form.title}
                    onChange={(e) => update("title", e.target.value)}
                    placeholder="Summarize the customer's experience"
                  />
                </label>
                <label className="rg-field rg-field-full">
                  <span>
                    Review content <b>*</b>
                  </span>
                  <textarea
                    className="rg-input rg-textarea"
                    required
                    minLength={1}
                    maxLength={10000}
                    rows={6}
                    value={form.content}
                    onChange={(e) => update("content", e.target.value)}
                    placeholder="Write the customer's feedback..."
                  />
                  <small className="rg-field-hint">
                    {form.content.length.toLocaleString()} / 10,000 characters
                  </small>
                </label>
                <label className="rg-field">
                  <span>
                    Rating <b>*</b>
                  </span>
                  <select
                    className="rg-input"
                    required
                    value={form.rating}
                    onChange={(e) => update("rating", e.target.value)}
                  >
                    <option value="5">5 — Excellent</option>
                    <option value="4">4 — Good</option>
                    <option value="3">3 — Average</option>
                    <option value="2">2 — Poor</option>
                    <option value="1">1 — Very poor</option>
                  </select>
                </label>
                <label className="rg-field">
                  <span>Reviewer identifier</span>
                  <input
                    className="rg-input"
                    maxLength={255}
                    value={form.reviewer_identifier}
                    onChange={(e) =>
                      update("reviewer_identifier", e.target.value)
                    }
                    placeholder="Name or customer reference"
                  />
                </label>
              </div>
              <div className="rg-modal-note">
                <Sparkles size={15} />
                <span>
                  Review analysis runs automatically after a review is created
                  or updated.
                </span>
              </div>
              <div className="rg-modal-actions">
                <button
                  className="rg-button rg-button-secondary"
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  className="rg-button rg-button-primary"
                  type="submit"
                  disabled={saving || (!editing && !products.length)}
                >
                  {saving ? (
                    <>
                      <span className="rg-spinner" />
                      Saving...
                    </>
                  ) : editing ? (
                    "Save changes"
                  ) : (
                    <>
                      <Plus size={17} />
                      Add review
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Reviews() {
  const { selectedOrganization } = useOutletContext();
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [busyReviewId, setBusyReviewId] = useState(null);

  const loadProducts = useCallback(async () => {
    if (!selectedOrganization?.id) {
      setProducts([]);
      return;
    }
    setProductsLoading(true);
    try {
      const response = await api.get("/products", {
        params: {
          organization_id: selectedOrganization.id,
          page: 1,
          page_size: 100,
        },
      });
      setProducts(response.data.items || []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load active products."));
    } finally {
      setProductsLoading(false);
    }
  }, [selectedOrganization?.id]);

  const loadReviews = useCallback(async () => {
    if (!selectedOrganization?.id) {
      setReviews([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/reviews", {
        params: {
          organization_id: selectedOrganization.id,
          search: search.trim() || undefined,
          rating: ratingFilter || undefined,
          source: sourceFilter || undefined,
          sentiment: sentimentFilter || undefined,
          risk_level: riskFilter || undefined,
          page,
          page_size: PAGE_SIZE,
        },
      });
      setReviews(response.data.items || []);
      setTotal(response.data.total || 0);
      setTotalPages(Math.max(1, response.data.total_pages || 1));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load reviews."));
    } finally {
      setLoading(false);
    }
  }, [
    selectedOrganization?.id,
    search,
    ratingFilter,
    sourceFilter,
    sentimentFilter,
    riskFilter,
    page,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    selectedOrganization?.id,
    search,
    ratingFilter,
    sourceFilter,
    sentimentFilter,
    riskFilter,
  ]);
  useEffect(() => {
    loadProducts();
  }, [loadProducts]);
  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const activeProducts = useMemo(
    () => products.filter((product) => product.status === "active"),
    [products],
  );
  const productNames = useMemo(
    () => new Map(products.map((product) => [product.id, product.name])),
    [products],
  );
  const stats = useMemo(
    () => ({
      average: reviews.length
        ? (
            reviews.reduce(
              (sum, review) => sum + Number(review.rating || 0),
              0,
            ) / reviews.length
          ).toFixed(1)
        : "—",
      highRisk: reviews.filter(
        (review) => review.analysis_status?.suspicious?.risk_level === "high",
      ).length,
      analyzed: reviews.filter((review) =>
        ["sentiment", "suspicious", "aspects"].every(
          (key) => review.analysis_status?.[key]?.status === "completed",
        ),
      ).length,
    }),
    [reviews],
  );
  const activeFilters = [
    ratingFilter,
    sourceFilter,
    sentimentFilter,
    riskFilter,
  ].filter(Boolean).length;

  function clearFilters() {
    setSearch("");
    setRatingFilter("");
    setSourceFilter("");
    setSentimentFilter("");
    setRiskFilter("");
  }
  function openCreate() {
    setEditingReview(null);
    setModalOpen(true);
  }
  function openEdit(review) {
    setEditingReview(review);
    setModalOpen(true);
  }

  async function saveReview(payload) {
    if (editingReview)
      await api.patch(`/reviews/${editingReview.id}`, payload, {
        params: { organization_id: selectedOrganization.id },
      });
    else await api.post("/reviews", payload);
    await loadReviews();
  }

  function canManage(review) {
    return (
      review.source !== "user_submitted" || review.submitted_by === user?.id
    );
  }

  async function deleteReview(review) {
    if (!canManage(review)) return;
    if (!window.confirm("Delete this review? This action cannot be undone."))
      return;
    setBusyReviewId(review.id);
    setError("");
    try {
      await api.delete(`/reviews/${review.id}`);
      await loadReviews();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete review."));
    } finally {
      setBusyReviewId(null);
    }
  }

  if (!selectedOrganization)
    return (
      <div className="rg-empty-org">
        <span className="rg-empty-icon">
          <MessageSquareText size={25} />
        </span>
        <h2>Select an organization</h2>
        <p>Create or select an organization to manage customer feedback.</p>
      </div>
    );

  return (
    <motion.div
      className="rg-page"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="rg-page-header">
        <div>
          <div className="rg-eyebrow">CUSTOMER VOICE</div>
          <h1>Reviews</h1>
          <p>
            Explore customer feedback and monitor automated review analysis.
          </p>
        </div>
        <button
          className="rg-button rg-button-primary"
          onClick={openCreate}
          disabled={!activeProducts.length || productsLoading}
          title={
            !activeProducts.length
              ? "Add an active product first"
              : "Add review"
          }
        >
          <Plus size={18} />
          Add review
        </button>
      </div>

      <div className="rg-stat-grid rg-review-stats">
        <div className="rg-stat-card">
          <span className="rg-stat-icon rg-stat-indigo">
            <MessageSquareText size={19} />
          </span>
          <div>
            <span className="rg-stat-label">Reviews found</span>
            <strong>{total.toLocaleString()}</strong>
            <small>Current filter results</small>
          </div>
        </div>
        <div className="rg-stat-card">
          <span className="rg-stat-icon rg-stat-amber">
            <Star size={19} />
          </span>
          <div>
            <span className="rg-stat-label">Average rating</span>
            <strong>
              {stats.average}
              <small className="rg-stat-inline"> / 5</small>
            </strong>
            <small>Visible reviews on this page</small>
          </div>
        </div>
        <div className="rg-stat-card">
          <span className="rg-stat-icon rg-stat-green">
            <ShieldCheck size={19} />
          </span>
          <div>
            <span className="rg-stat-label">Fully analyzed</span>
            <strong>{stats.analyzed}</strong>
            <small>All three analysis checks completed</small>
          </div>
        </div>
        <div className="rg-stat-card">
          <span className="rg-stat-icon rg-stat-rose">
            <AlertCircle size={19} />
          </span>
          <div>
            <span className="rg-stat-label">High-risk reviews</span>
            <strong>{stats.highRisk}</strong>
            <small>Visible reviews on this page</small>
          </div>
        </div>
      </div>

      <section className="rg-panel rg-reviews-panel">
        <div className="rg-review-toolbar-top">
          <div>
            <h2>Customer feedback</h2>
            <p>
              Search, filter and inspect the reviews received by your
              organization.
            </p>
          </div>
          <button
            className="rg-icon-button rg-refresh-button"
            onClick={loadReviews}
            disabled={loading}
            title="Refresh reviews"
            aria-label="Refresh reviews"
          >
            <RefreshCw size={17} className={loading ? "rg-spin" : ""} />
          </button>
        </div>
        <div className="rg-review-filters">
          <div className="rg-search-wrap">
            <Search size={18} />
            <input
              aria-label="Search reviews"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search review title or content..."
            />
          </div>
          <label className="rg-filter-select">
            <span>Rating</span>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
            >
              <option value="">All ratings</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
              <option value="2">2 stars</option>
              <option value="1">1 star</option>
            </select>
          </label>
          <label className="rg-filter-select">
            <span>Source</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All sources</option>
              <option value="sample">Sample data</option>
              <option value="user_submitted">User submitted</option>
              <option value="csv_upload">CSV upload</option>
            </select>
          </label>
          <label className="rg-filter-select">
            <span>Sentiment</span>
            <select
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value)}
            >
              <option value="">All sentiments</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </label>
          <label className="rg-filter-select">
            <span>Risk level</span>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
            >
              <option value="">All risk levels</option>
              <option value="low">Low risk</option>
              <option value="medium">Medium risk</option>
              <option value="high">High risk</option>
            </select>
          </label>
        </div>
        {(activeFilters > 0 || search) && (
          <div className="rg-filter-summary">
            <span>
              <SlidersHorizontal size={14} />
              {activeFilters + (search ? 1 : 0)} active filter
              {activeFilters + (search ? 1 : 0) === 1 ? "" : "s"}
            </span>
            <button onClick={clearFilters}>
              Clear filters <X size={13} />
            </button>
          </div>
        )}
        {error && (
          <div className="rg-alert rg-alert-error">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        <div className="rg-review-list">
          {loading ? (
            Array.from({ length: 4 }).map((_, index) => (
              <div className="rg-review-skeleton" key={index}>
                <span />
                <span />
                <span />
              </div>
            ))
          ) : reviews.length === 0 ? (
            <div className="rg-empty-state">
              <span className="rg-empty-icon">
                <MessageSquareText size={26} />
              </span>
              <h3>
                {search || activeFilters
                  ? "No reviews match these filters"
                  : "No reviews yet"}
              </h3>
              <p>
                {search || activeFilters
                  ? "Try changing the search term or clearing one or more filters."
                  : "When customers leave feedback, it will appear here."}
              </p>
              {search || activeFilters ? (
                <button
                  className="rg-button rg-button-secondary rg-button-small"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  className="rg-button rg-button-primary rg-button-small"
                  onClick={openCreate}
                  disabled={!activeProducts.length}
                >
                  <Plus size={16} />
                  Add review
                </button>
              )}
            </div>
          ) : (
            reviews.map((review) => {
              const allowed = canManage(review);
              const sentiment = review.analysis_status?.sentiment;
              const suspicious = review.analysis_status?.suspicious;
              const aspects = review.analysis_status?.aspects;
              return (
                <motion.article
                  className="rg-review-card"
                  key={review.id}
                  initial={{ opacity: 0, y: 7 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="rg-review-card-top">
                    <div className="rg-review-rating">
                      <span className="rg-rating-number">
                        {review.rating}.0
                      </span>
                      <Stars rating={review.rating} />
                    </div>
                    <div className="rg-review-meta">
                      <span className="rg-source-pill">
                        {sourceLabel(review.source)}
                      </span>
                      <span>
                        <CalendarDays size={13} />
                        {formatDate(review.review_date || review.created_at)}
                      </span>
                      <span>
                        <Package size={13} />
                        {productNames.get(review.product_id) ||
                          `Product #${review.product_id}`}
                      </span>
                    </div>
                    <div className="rg-review-actions">
                      {allowed ? (
                        <>
                          <button
                            className="rg-icon-button"
                            onClick={() => openEdit(review)}
                            title="Edit review"
                            aria-label="Edit review"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="rg-icon-button rg-danger-icon"
                            onClick={() => deleteReview(review)}
                            disabled={busyReviewId === review.id}
                            title="Delete review"
                            aria-label="Delete review"
                          >
                            {busyReviewId === review.id ? (
                              <span className="rg-spinner" />
                            ) : (
                              <Trash2 size={15} />
                            )}
                          </button>
                        </>
                      ) : (
                        <span className="rg-protected-label">
                          <ShieldCheck size={14} />
                          Customer submitted
                        </span>
                      )}
                    </div>
                  </div>
                  <h3 className="rg-review-title">
                    {review.title || "Customer review"}
                  </h3>
                  <p className="rg-review-content">{review.content}</p>
                  <div className="rg-review-footer">
                    <div className="rg-reviewer">
                      <span className="rg-avatar-mini">
                        <UserRound size={14} />
                      </span>
                      <span>
                        {review.reviewer_identifier || "Anonymous reviewer"}
                      </span>
                    </div>
                    <div className="rg-analysis-group">
                      <AnalysisPill
                        label="Sentiment"
                        analysis={sentiment}
                        type="sentiment"
                      />
                      <AnalysisPill
                        label="Risk"
                        analysis={suspicious}
                        type="risk"
                      />
                      <AnalysisPill
                        label="Aspects"
                        analysis={aspects}
                        type="aspects"
                      />
                    </div>
                  </div>
                </motion.article>
              );
            })
          )}
        </div>
        <div className="rg-pagination">
          <span>
            Showing {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–
            {Math.min(page * PAGE_SIZE, total)} of {total}
          </span>
          <div>
            <button
              className="rg-page-button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              <ChevronLeft size={16} />
              Previous
            </button>
            <button
              className="rg-page-button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
      <ReviewModal
        open={modalOpen}
        review={editingReview}
        products={activeProducts}
        onClose={() => setModalOpen(false)}
        onSaved={saveReview}
      />
    </motion.div>
  );
}
