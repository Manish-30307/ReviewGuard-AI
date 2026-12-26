import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Package,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Phase8.css";
import "./SampleData.css";

const inputClass = "rg8-input";
export default function CustomerProductDetail() {
  const { productId } = useParams();
  const { user } = useAuth();
  const [product, setProduct] = useState(null),
    [reviews, setReviews] = useState([]),
    [myReview, setMyReview] = useState(null),
    [summary, setSummary] = useState(null),
    [issues, setIssues] = useState([]),
    [sentimentStats, setSentimentStats] = useState(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [reviewForm, setReviewForm] = useState({
      title: "",
      content: "",
      rating: "5",
    }),
    [reviewMessage, setReviewMessage] = useState(""),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(null),
    [asking, setAsking] = useState(false),
    [submitting, setSubmitting] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, r, m] = await Promise.all([
        api.get(`/products/${productId}`),
        api.get("/reviews", {
          params: { product_id: productId, page: 1, page_size: 30 },
        }),
        api.get("/reviews/mine", {
          params: { product_id: productId, page: 1, page_size: 1 },
        }),
      ]);
      setProduct(p.data);
      setReviews(r.data.items || []);
      setMyReview(
        (m.data.items || []).find(
          (x) => Number(x.product_id) === Number(productId),
        ) || null,
      );
      const [s, i, ss] = await Promise.allSettled([
        api.get(`/analysis/products/${productId}/summary`),
        api.get(`/analysis/products/${productId}/issues`),
        api.get(`/products/${productId}/sentiment-summary`),
      ]);
      setSummary(s.status === "fulfilled" ? s.value.data : null);
      setIssues(i.status === "fulfilled" ? i.value.data.issues || [] : []);
      setSentimentStats(ss.status === "fulfilled" ? ss.value.data : null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load this product.");
    } finally {
      setLoading(false);
    }
  }, [productId]);
  useEffect(() => {
    load();
  }, [load]);
  async function submitReview(e) {
    e.preventDefault();
    setSubmitting(true);
    setReviewMessage("");
    try {
      await api.post("/reviews", {
        product_id: Number(productId),
        title: reviewForm.title.trim() || null,
        content: reviewForm.content.trim(),
        rating: Number(reviewForm.rating),
      });
      setReviewMessage(
        "Your review was submitted. AI analysis may take a little time.",
      );
      setReviewForm({ title: "", content: "", rating: "5" });
      await load();
    } catch (err) {
      setReviewMessage(
        err.response?.data?.detail || "Unable to submit review.",
      );
    } finally {
      setSubmitting(false);
    }
  }
  async function askQuestion(e) {
    e.preventDefault();
    setAsking(true);
    setAnswer(null);
    try {
      const { data } = await api.post(`/products/${productId}/qa`, {
        question,
        limit: 5,
      });
      setAnswer(data);
    } catch (err) {
      setAnswer({
        answer: err.response?.data?.detail || "Unable to answer this question.",
        evidence: [],
        limitations: [],
      });
    } finally {
      setAsking(false);
    }
  }
  if (loading)
    return (
      <main className="rg8-page">
        <div className="rg8-detail-skeleton">
          <i />
          <i />
          <i />
        </div>
      </main>
    );
  if (error || !product)
    return (
      <main className="rg8-page">
        <div className="rg8-alert is-error">
          {error || "Product not found."}
        </div>
        <Link to="/customer" className="rg8-back">
          <ArrowLeft size={15} /> Back to products
        </Link>
      </main>
    );
  const average =
    sentimentStats?.average_rating ??
    (reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : "—");
  const distribution = sentimentStats?.distribution || [];
  return (
    <main className="rg8-page rg8-detail-page">
      <Link to="/customer" className="rg8-back">
        <ArrowLeft size={15} /> Back to products
      </Link>
      <section className="rg8-detail-hero">
        <div className="rg8-detail-image">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} />
          ) : (
            <Package size={58} />
          )}
        </div>
        <div className="rg8-detail-copy">
          <span className="rg8-eyebrow">
            {product.brand || product.category || "PRODUCT"}
          </span>

          {product.sku?.startsWith("RG-DEMO-") && (
            <span className="rg8-sample-badge">Sample product</span>
          )}
          <h1>{product.name}</h1>
          <p>
            {product.description || "No product description has been provided."}
          </p>
          <div className="rg8-product-facts">
            <span>
              <Star size={17} fill="currentColor" /> <b>{average}</b> average
              rating
            </span>
            <span>
              <MessageCircle size={16} />{" "}
              {sentimentStats?.total_reviews ?? reviews.length} reviews
            </span>
          </div>
        </div>
      </section>
      <section className="rg8-section">
        <div className="rg8-section-heading">
          <div>
            <span className="rg8-eyebrow">CUSTOMER FEEDBACK</span>
            <h2>Sentiment overview</h2>
          </div>
          <span className="rg8-muted">
            {sentimentStats?.analysed_reviews || 0} of{" "}
            {sentimentStats?.total_reviews || 0} analysed
          </span>
        </div>
        {reviews.some((review) => review.source === "sample") && (
          <p className="rg8-sample-notice">
            Some reviews below are sample demonstration content. They are not
            verified customer-submitted reviews.
          </p>
        )}
        <div className="rg8-sentiment-grid">
          {["positive", "neutral", "negative"].map((kind) => {
            const item = distribution.find((x) => x.sentiment === kind) || {
              count: 0,
              percentage: 0,
            };
            return (
              <div className={`rg8-sentiment-card is-${kind}`} key={kind}>
                <span>{kind}</span>
                <strong>{item.count}</strong>
                <small>{item.percentage}% of analysed reviews</small>
                <div>
                  <i
                    style={{
                      width: `${Math.max(0, Math.min(100, Number(item.percentage) || 0))}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="rg8-insight-grid">
        <article className="rg8-section">
          <div className="rg8-section-heading">
            <div>
              <span className="rg8-eyebrow">
                <Sparkles size={12} /> AI-POWERED
              </span>
              <h2>Review summary</h2>
            </div>
          </div>
          {summary ? (
            <>
              <p className="rg8-summary-text">
                {summary.summary_text || "Summary not available."}
              </p>
              {summary.positive_summary && (
                <div className="rg8-feedback-note is-positive">
                  <b>What customers love</b>
                  <p>{summary.positive_summary}</p>
                </div>
              )}
              {summary.negative_summary && (
                <div className="rg8-feedback-note is-negative">
                  <b>What could improve</b>
                  <p>{summary.negative_summary}</p>
                </div>
              )}
              <small className="rg8-muted">
                Based on {summary.review_count} reviews
              </small>
            </>
          ) : (
            <p className="rg8-muted">
              A product summary has not been generated yet.
            </p>
          )}
        </article>
        <article className="rg8-section">
          <div className="rg8-section-heading">
            <div>
              <span className="rg8-eyebrow">CUSTOMER PAIN POINTS</span>
              <h2>Frequently reported issues</h2>
            </div>
          </div>
          {issues.length ? (
            <div className="rg8-issue-list">
              {issues.slice(0, 6).map((issue) => (
                <div
                  className="rg8-issue-row"
                  key={`${issue.issue_key}-${issue.id}`}
                >
                  <div>
                    <b>{issue.issue_name}</b>
                    <small>
                      {issue.negative_review_count} negative mentions
                    </small>
                  </div>
                  <span>{issue.severity}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="rg8-muted">
              No product issues have been generated yet.
            </p>
          )}
        </article>
      </section>
      <section className="rg8-section">
        <div className="rg8-section-heading">
          <div>
            <span className="rg8-eyebrow">
              <Sparkles size={12} /> REVIEW INTELLIGENCE
            </span>
            <h2>Ask about this product</h2>
            <p>Get answers grounded in stored customer reviews.</p>
          </div>
        </div>
        <form className="rg8-qa-form" onSubmit={askQuestion}>
          <input
            className={inputClass}
            minLength={5}
            maxLength={500}
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What do customers say about the quality?"
          />
          <button className="rg8-button rg8-primary" disabled={asking}>
            {asking ? (
              "Searching…"
            ) : (
              <>
                <MessageCircle size={15} /> Ask question
              </>
            )}
          </button>
        </form>
        {answer && (
          <div className="rg8-answer">
            <p>{answer.answer}</p>
            {answer.evidence?.length > 0 && (
              <>
                <b>Supporting review evidence</b>
                {answer.evidence.map((item) => (
                  <blockquote key={item.review_id}>
                    {item.excerpt}
                    <small>
                      Review #{item.review_id} · {item.rating}/5
                    </small>
                  </blockquote>
                ))}
              </>
            )}
            {answer.limitations?.map((x, i) => (
              <small key={i}>{x}</small>
            ))}
          </div>
        )}
      </section>
      <section className="rg8-review-layout">
        <article className="rg8-section">
          <div className="rg8-section-heading">
            <div>
              <span className="rg8-eyebrow">COMMUNITY FEEDBACK</span>
              <h2>Customer reviews</h2>
            </div>
            <span className="rg8-count-pill">{reviews.length} shown</span>
          </div>
          {reviews.length ? (
            <div className="rg8-review-list">
              {reviews.map((r) => (
                <article className="rg8-review" key={r.id}>
                  <div className="rg8-review-top">
                    <b>{r.title || "Customer review"}</b>

                    <span className="rg8-stars">
                      {"★".repeat(r.rating)}
                      {"☆".repeat(5 - r.rating)}
                    </span>

                    {r.source === "sample" && (
                      <span className="rg8-sample-badge">Sample review</span>
                    )}
                  </div>
                  <p>{r.content}</p>
                  <small>
                    {r.created_at
                      ? new Date(r.created_at).toLocaleDateString()
                      : ""}
                  </small>
                </article>
              ))}
            </div>
          ) : (
            <p className="rg8-muted">
              No reviews yet. Be the first to share your experience.
            </p>
          )}
        </article>
        <aside className="rg8-section rg8-write-review">
          <span className="rg8-eyebrow">SHARE YOUR EXPERIENCE</span>
          <h2>Write a review</h2>
          {user?.role === "customer" && myReview ? (
            <div className="rg8-review-exists">
              <CheckCircle2 size={18} /> You have already reviewed this product.{" "}
              <Link to="/customer/my-reviews">Manage review</Link>
            </div>
          ) : user?.role === "customer" ? (
            <form onSubmit={submitReview} className="rg8-review-form">
              <label>
                Review title
                <input
                  className={inputClass}
                  maxLength={255}
                  value={reviewForm.title}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, title: e.target.value })
                  }
                  placeholder="Summarize your experience"
                />
              </label>
              <label>
                Your rating
                <select
                  className={inputClass}
                  value={reviewForm.rating}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, rating: e.target.value })
                  }
                >
                  {[5, 4, 3, 2, 1].map((v) => (
                    <option key={v} value={v}>
                      {v} star{v > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Your review
                <textarea
                  className={inputClass}
                  required
                  minLength={1}
                  maxLength={10000}
                  value={reviewForm.content}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, content: e.target.value })
                  }
                  placeholder="Tell other customers about your experience…"
                />
              </label>
              <button className="rg8-button rg8-primary" disabled={submitting}>
                {submitting ? (
                  "Submitting…"
                ) : (
                  <>
                    <Send size={15} /> Submit review
                  </>
                )}
              </button>
              {reviewMessage && (
                <p className="rg8-form-message" role="status">
                  {reviewMessage}
                </p>
              )}
            </form>
          ) : (
            <p className="rg8-muted">
              Sign in with a customer account to submit a review.
            </p>
          )}
        </aside>
      </section>
    </main>
  );
}
