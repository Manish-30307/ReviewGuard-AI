import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Clock3,
  FileText,
  Gauge,
  Layers3,
  LoaderCircle,
  Package,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import api from "../services/api";
import "./BusinessAIWorkbench.css";

const DEFAULT_WINDOW_DAYS = 90;
const BATCH_LIMIT = 100;

function getErrorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function percentage(value, total) {
  if (!total) return 0;
  return Math.round((Number(value || 0) / total) * 100);
}

function StatCard({ icon: Icon, label, value, helper, tone = "violet", loading = false }) {
  return (
    <article className="rg-ai-stat-card">
      <div className={`rg-ai-stat-icon is-${tone}`}><Icon size={19} /></div>
      <div className="rg-ai-stat-copy">
        <span className="rg-ai-stat-label">{label}</span>
        {loading ? <span className="rg-ai-stat-skeleton" /> : <strong>{value}</strong>}
        <small>{helper}</small>
      </div>
    </article>
  );
}

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="rg-ai-section-heading">
      <div>
        {eyebrow && <span className="rg-ai-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function EmptyState({ icon: Icon = FileText, title, description }) {
  return (
    <div className="rg-ai-empty">
      <span className="rg-ai-empty-icon"><Icon size={21} /></span>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function DistributionRow({ label, count, total, tone }) {
  const value = percentage(count, total);
  return (
    <div className="rg-ai-distribution-row">
      <div className="rg-ai-distribution-label">
        <span><i className={`rg-ai-dot is-${tone}`} />{label}</span>
        <strong>{formatNumber(count)} <small>{value}%</small></strong>
      </div>
      <div className="rg-ai-track"><span className={`is-${tone}`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function RiskBadge({ level, score }) {
  const safeLevel = (level || "unknown").toLowerCase();
  return (
    <span className={`rg-ai-risk-badge is-${safeLevel}`}>
      <i />
      {safeLevel === "unknown" ? "Unknown risk" : `${safeLevel} risk`}
      {score !== null && score !== undefined ? ` · ${score}/100` : ""}
    </span>
  );
}

function FreshnessBadge({ stale, label }) {
  return (
    <span className={`rg-ai-freshness ${stale ? "is-stale" : "is-current"}`}>
      {stale ? <Clock3 size={13} /> : <CheckCircle2 size={13} />}
      {label}: {stale ? "Needs refresh" : "Current"}
    </span>
  );
}

function AnalysisAction({ icon: Icon, tone, title, description, footnote, disabled, loading, onClick }) {
  return (
    <button type="button" className={`rg-ai-action-card is-${tone}`} onClick={onClick} disabled={disabled}>
      <span className="rg-ai-action-icon">{loading ? <LoaderCircle className="rg-ai-spin" size={21} /> : <Icon size={21} />}</span>
      <span className="rg-ai-action-copy">
        <strong>{title}</strong>
        <span>{description}</span>
        <small>{footnote}</small>
      </span>
      <span className="rg-ai-action-arrow">{loading ? "Running…" : "Run analysis"} <ArrowUpRight size={15} /></span>
    </button>
  );
}

export default function BusinessAIWorkbench() {
  const { selectedOrganization } = useOutletContext();
  const organizationId = selectedOrganization?.id;

  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [windowDays, setWindowDays] = useState(DEFAULT_WINDOW_DAYS);
  const [force, setForce] = useState(false);

  const [sentimentSummary, setSentimentSummary] = useState(null);
  const [riskSummary, setRiskSummary] = useState(null);
  const [suspiciousItems, setSuspiciousItems] = useState([]);
  const [suspiciousReviews, setSuspiciousReviews] = useState({});
  const [suspiciousTotal, setSuspiciousTotal] = useState(0);

  const [freshness, setFreshness] = useState(null);
  const [productSummary, setProductSummary] = useState(null);
  const [issues, setIssues] = useState([]);
  const [aspects, setAspects] = useState([]);

  const [initialLoading, setInitialLoading] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [productLoading, setProductLoading] = useState(false);
  const [runningKey, setRunningKey] = useState("");
  const [pageError, setPageError] = useState("");
  const [actionNotice, setActionNotice] = useState(null);

  const selectedProduct = useMemo(
    () => products.find((item) => String(item.id) === String(productId)) || null,
    [products, productId],
  );

  const loadProducts = useCallback(async () => {
    if (!organizationId) {
      setProducts([]);
      setProductId("");
      return;
    }

    const { data } = await api.get("/products", {
      params: {
        organization_id: organizationId,
        page: 1,
        page_size: 100,
        status: "active",
      },
    });

    const items = data.items || [];
    setProducts(items);
    setProductId((current) => {
      if (current && items.some((item) => String(item.id) === String(current))) return current;
      return items[0] ? String(items[0].id) : "";
    });
  }, [organizationId]);

  const loadOverview = useCallback(async () => {
    if (!organizationId) {
      setSentimentSummary(null);
      setRiskSummary(null);
      setSuspiciousItems([]);
      setSuspiciousTotal(0);
      return;
    }

    setOverviewLoading(true);
    const [sentimentResult, riskResult, suspiciousResult] = await Promise.allSettled([
      api.get("/analysis/sentiment/summary", { params: { organization_id: organizationId } }),
      api.get("/analysis/suspicious/summary", { params: { organization_id: organizationId } }),
      api.get("/analysis/suspicious", {
        params: { organization_id: organizationId, suspicious_only: true, page: 1, page_size: 8 },
      }),
    ]);

    if (sentimentResult.status === "fulfilled") setSentimentSummary(sentimentResult.value.data);
    else setSentimentSummary(null);

    if (riskResult.status === "fulfilled") setRiskSummary(riskResult.value.data);
    else setRiskSummary(null);

    if (suspiciousResult.status === "fulfilled") {
      const items = suspiciousResult.value.data.items || [];
      setSuspiciousItems(items);
      setSuspiciousTotal(suspiciousResult.value.data.total || 0);

      const entries = await Promise.all(items.map(async (item) => {
        try {
          const response = await api.get(`/reviews/${item.review_id}`);
          return [item.review_id, response.data];
        } catch {
          return [item.review_id, null];
        }
      }));
      setSuspiciousReviews(Object.fromEntries(entries));
    } else {
      setSuspiciousItems([]);
      setSuspiciousTotal(0);
    }

    setOverviewLoading(false);
  }, [organizationId]);

  const loadProductInsights = useCallback(async () => {
    if (!organizationId || !productId) {
      setFreshness(null);
      setProductSummary(null);
      setIssues([]);
      setAspects([]);
      return;
    }

    setProductLoading(true);
    const params = { organization_id: organizationId };
    const [freshResult, summaryResult, issuesResult, aspectsResult] = await Promise.allSettled([
      api.get(`/analysis/products/${productId}/freshness`, {
        params: { ...params, window_days: windowDays },
      }),
      api.get(`/analysis/products/${productId}/summary`, {
        params: { window_days: windowDays },
      }),
      api.get(`/analysis/products/${productId}/issues`, {
        params: { window_days: windowDays },
      }),
      api.get(`/analysis/aspects/products/${productId}`, { params }),
    ]);

    setFreshness(freshResult.status === "fulfilled" ? freshResult.value.data : null);
    setProductSummary(summaryResult.status === "fulfilled" ? summaryResult.value.data : null);
    setIssues(issuesResult.status === "fulfilled" ? issuesResult.value.data.issues || [] : []);
    setAspects(aspectsResult.status === "fulfilled" ? aspectsResult.value.data.items || [] : []);
    setProductLoading(false);
  }, [organizationId, productId, windowDays]);

  const refreshAll = useCallback(async () => {
    if (!organizationId) return;
    setPageError("");
    setInitialLoading(true);
    try {
      await loadProducts();
      await loadOverview();
    } catch (error) {
      setPageError(getErrorMessage(error, "Unable to load AI insights for this organization."));
    } finally {
      setInitialLoading(false);
    }
  }, [organizationId, loadProducts, loadOverview]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    loadProductInsights();
  }, [loadProductInsights]);

  async function runAnalysis(key, label, request) {
    if (!organizationId || runningKey) return;
    setRunningKey(key);
    setPageError("");
    setActionNotice(null);

    try {
      const { data } = await request();
      const processed = Number(data?.processed || 0);
      const skipped = Number(data?.skipped || 0);
      setActionNotice({
        type: "success",
        title: `${label} finished`,
        description: `${formatNumber(processed)} review(s) processed and ${formatNumber(skipped)} already completed or skipped.`,
      });
      await Promise.all([loadOverview(), loadProductInsights()]);
    } catch (error) {
      setPageError(getErrorMessage(error, `${label} failed. Check backend availability and logs.`));
    } finally {
      setRunningKey("");
    }
  }

  function runSentiment() {
    return runAnalysis("sentiment", "Sentiment analysis", () =>
      api.post("/analysis/sentiment/batch", {
        organization_id: organizationId,
        limit: BATCH_LIMIT,
        force,
      }),
    );
  }

  function runSuspicious() {
    return runAnalysis("suspicious", "Suspicious review detection", () =>
      api.post("/analysis/suspicious/batch", {
        organization_id: organizationId,
        limit: BATCH_LIMIT,
        force,
      }),
    );
  }

  function runAspects() {
    return runAnalysis("aspects", "Aspect analysis", () =>
      api.post("/analysis/aspects/batch", null, {
        params: { organization_id: organizationId, limit: BATCH_LIMIT, force },
      }),
    );
  }

  function generateProductInsights() {
    return runAnalysis("product", "Product insight generation", () =>
      api.post(`/analysis/products/${productId}/generate`, {
        organization_id: organizationId,
        window_days: windowDays,
      }),
    );
  }

  const sentimentTotal = sentimentSummary?.total_analyzed || 0;
  const riskTotal = riskSummary?.total_analyzed || 0;
  const riskCounts = [
    { label: "Low risk", count: riskSummary?.low_risk_count || 0, tone: "green" },
    { label: "Medium risk", count: riskSummary?.medium_risk_count || 0, tone: "amber" },
    { label: "High risk", count: riskSummary?.high_risk_count || 0, tone: "rose" },
  ];

  if (!organizationId) {
    return (
      <div className="rg-ai-no-org">
        <span><Layers3 size={25} /></span>
        <h2>Select an organization</h2>
        <p>Choose an organization from the workspace switcher to inspect its AI analysis.</p>
      </div>
    );
  }

  return (
    <main className="rg-ai-page">
      <header className="rg-ai-page-header">
        <div>
          <div className="rg-ai-kicker"><span className="rg-ai-kicker-pulse" /> AI OPERATIONS / INSIGHTS</div>
          <h1>AI insights workbench</h1>
          <p>Turn customer feedback into sentiment signals, risk findings and product-level intelligence.</p>
          <div className="rg-ai-org-context"><Layers3 size={14} /> {selectedOrganization.name || "Selected organization"}</div>
        </div>
        <button type="button" className="rg-ai-button rg-ai-button-secondary" onClick={refreshAll} disabled={initialLoading || overviewLoading}>
          <RefreshCw size={16} className={initialLoading || overviewLoading ? "rg-ai-spin" : ""} />
          Refresh data
        </button>
      </header>

      {pageError && (
        <div className="rg-ai-alert is-error" role="alert">
          <AlertCircle size={18} />
          <div><strong>Something needs attention</strong><p>{pageError}</p></div>
          <button type="button" onClick={() => setPageError("")} aria-label="Dismiss error">×</button>
        </div>
      )}

      {actionNotice && (
        <div className="rg-ai-alert is-success" role="status">
          <CheckCircle2 size={18} />
          <div><strong>{actionNotice.title}</strong><p>{actionNotice.description}</p></div>
          <button type="button" onClick={() => setActionNotice(null)} aria-label="Dismiss notification">×</button>
        </div>
      )}

      <section className="rg-ai-stat-grid">
        <StatCard icon={BrainCircuit} label="Reviews analysed" value={formatNumber(sentimentSummary?.total_analyzed)} helper="Completed sentiment analyses" tone="violet" loading={initialLoading} />
        <StatCard icon={TrendingUp} label="Positive feedback" value={formatNumber(sentimentSummary?.positive)} helper={`${percentage(sentimentSummary?.positive, sentimentTotal)}% of analysed reviews`} tone="green" loading={initialLoading} />
        <StatCard icon={ShieldAlert} label="Flagged reviews" value={formatNumber(riskSummary?.suspicious_count)} helper={`${formatNumber(riskSummary?.high_risk_count)} high-risk findings`} tone="rose" loading={initialLoading} />
        <StatCard icon={Gauge} label="Average risk score" value={riskSummary?.average_risk_score == null ? "—" : `${Math.round(riskSummary.average_risk_score)}/100`} helper="Across completed risk analyses" tone="amber" loading={initialLoading} />
      </section>

      <section className="rg-ai-panel rg-ai-analysis-panel">
        <SectionHeading
          eyebrow="RUN ANALYSIS"
          title="Organization-wide intelligence"
          description={`Each batch processes up to ${BATCH_LIMIT} reviews. Existing completed results are reused unless force re-analysis is enabled.`}
        />
        <div className="rg-ai-analysis-actions">
          <AnalysisAction
            icon={BrainCircuit}
            tone="violet"
            title="Sentiment analysis"
            description="Classify customer feedback as positive, neutral or negative and calculate confidence."
            footnote="Model-based review classification"
            disabled={Boolean(runningKey)}
            loading={runningKey === "sentiment"}
            onClick={runSentiment}
          />
          <AnalysisAction
            icon={ShieldAlert}
            tone="rose"
            title="Suspicious review detection"
            description="Score review risk and surface the detection reasons behind flagged feedback."
            footnote="Risk score and reason codes"
            disabled={Boolean(runningKey)}
            loading={runningKey === "suspicious"}
            onClick={runSuspicious}
          />
          <AnalysisAction
            icon={ScanSearch}
            tone="blue"
            title="Aspect sentiment analysis"
            description="Extract product features mentioned in reviews and classify their sentiment."
            footnote="Feature-level feedback signals"
            disabled={Boolean(runningKey)}
            loading={runningKey === "aspects"}
            onClick={runAspects}
          />
        </div>
        <div className="rg-ai-analysis-options">
          <label className="rg-ai-checkbox">
            <input type="checkbox" checked={force} onChange={(event) => setForce(event.target.checked)} disabled={Boolean(runningKey)} />
            <span className="rg-ai-checkbox-ui" />
            <span><strong>Force re-analysis</strong><small>Reprocess reviews that already have completed results. This can take longer.</small></span>
          </label>
          <span className="rg-ai-batch-note"><Zap size={14} /> Batch limit: {BATCH_LIMIT} reviews per run</span>
        </div>
      </section>

      <div className="rg-ai-overview-grid">
        <section className="rg-ai-panel">
          <SectionHeading eyebrow="SENTIMENT OVERVIEW" title="Customer sentiment" description="Distribution of reviews with completed sentiment analysis." />
          {initialLoading ? (
            <div className="rg-ai-chart-skeleton"><span /><span /><span /></div>
          ) : sentimentTotal ? (
            <div className="rg-ai-distribution">
              <div className="rg-ai-sentiment-total"><strong>{formatNumber(sentimentTotal)}</strong><span>analysed reviews</span></div>
              <DistributionRow label="Positive" count={sentimentSummary?.positive} total={sentimentTotal} tone="green" />
              <DistributionRow label="Neutral" count={sentimentSummary?.neutral} total={sentimentTotal} tone="slate" />
              <DistributionRow label="Negative" count={sentimentSummary?.negative} total={sentimentTotal} tone="rose" />
              <div className="rg-ai-confidence"><span>Average model confidence</span><strong>{sentimentSummary?.average_confidence == null ? "—" : `${Math.round(sentimentSummary.average_confidence * 100)}%`}</strong></div>
            </div>
          ) : (
            <EmptyState icon={BrainCircuit} title="No sentiment results yet" description="Run sentiment analysis to populate this overview." />
          )}
        </section>

        <section className="rg-ai-panel">
          <SectionHeading eyebrow="REVIEW SAFETY" title="Risk distribution" description="Risk levels among reviews with completed suspicious-review analysis." />
          {initialLoading ? (
            <div className="rg-ai-chart-skeleton"><span /><span /><span /></div>
          ) : riskTotal ? (
            <div className="rg-ai-distribution">
              <div className="rg-ai-sentiment-total"><strong>{formatNumber(riskTotal)}</strong><span>reviews assessed</span></div>
              {riskCounts.map((item) => (
                <DistributionRow key={item.label} label={item.label} count={item.count} total={riskTotal} tone={item.tone} />
              ))}
              <div className="rg-ai-risk-foot">
                <span><ShieldCheck size={15} /> {formatNumber(riskSummary?.not_suspicious_count)} not flagged</span>
                <span><AlertTriangle size={15} /> {formatNumber(riskSummary?.suspicious_count)} flagged</span>
              </div>
            </div>
          ) : (
            <EmptyState icon={ShieldCheck} title="No risk results yet" description="Run suspicious review detection to assess existing feedback." />
          )}
        </section>
      </div>

      <section className="rg-ai-panel">
        <SectionHeading
          eyebrow="RISK MONITORING"
          title="Suspicious review findings"
          description={`${formatNumber(suspiciousTotal)} completed suspicious finding(s) across this organization. Showing the highest-risk results first.`}
          action={<button type="button" className="rg-ai-button rg-ai-button-secondary rg-ai-button-compact" onClick={loadOverview} disabled={overviewLoading}><RefreshCw size={14} className={overviewLoading ? "rg-ai-spin" : ""} /> Refresh</button>}
        />
        {overviewLoading ? (
          <div className="rg-ai-review-skeletons"><span /><span /></div>
        ) : suspiciousItems.length ? (
          <div className="rg-ai-risk-list">
            {suspiciousItems.map((item) => {
              const review = suspiciousReviews[item.review_id];
              return (
                <article className="rg-ai-risk-item" key={item.review_id}>
                  <div className="rg-ai-risk-item-main">
                    <div className="rg-ai-risk-item-heading">
                      <span className="rg-ai-review-id">REVIEW #{item.review_id}</span>
                      <RiskBadge level={item.risk_level} score={item.risk_score} />
                    </div>
                    <h3>{review?.title || "Customer review flagged for inspection"}</h3>
                    <p>{review?.content || "Review content could not be loaded. The risk analysis result is still available."}</p>
                    <div className="rg-ai-reason-list">
                      {(item.detection_reasons || []).map((reason) => (
                        <span key={`${item.review_id}-${reason.code}`} title={reason.code}>{reason.description}</span>
                      ))}
                    </div>
                    <small className="rg-ai-analysis-date"><Clock3 size={12} /> Analysed {formatDate(item.analyzed_at)}</small>
                  </div>
                  <div className="rg-ai-risk-score">
                    <strong>{item.risk_score ?? "—"}</strong><span>risk score</span>
                    <div className="rg-ai-score-track"><i style={{ width: `${Math.max(0, Math.min(100, Number(item.risk_score || 0)))}%` }} /></div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={ShieldCheck} title="No suspicious reviews found" description="No completed high-risk findings are currently available. Run suspicious review detection to assess unanalysed reviews." />
        )}
      </section>

      <section className="rg-ai-panel rg-ai-product-panel">
        <SectionHeading
          eyebrow="PRODUCT INTELLIGENCE"
          title="Understand feedback by product"
          description="Review summaries, recurring issues and feature-level sentiment for a selected product."
        />
        <div className="rg-ai-product-controls">
          <label className="rg-ai-select-field">
            <span>Product</span>
            <select value={productId} onChange={(event) => setProductId(event.target.value)} disabled={!products.length || Boolean(runningKey)}>
              <option value="">Select an active product</option>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
          </label>
          <label className="rg-ai-select-field rg-ai-window-select">
            <span>Review window</span>
            <select value={windowDays} onChange={(event) => setWindowDays(Number(event.target.value))}>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={180}>Last 180 days</option>
              <option value={365}>Last 365 days</option>
            </select>
          </label>
          <button type="button" className="rg-ai-button rg-ai-button-primary" onClick={generateProductInsights} disabled={!productId || Boolean(runningKey)}>
            {runningKey === "product" ? <LoaderCircle className="rg-ai-spin" size={16} /> : <Sparkles size={16} />}
            {runningKey === "product" ? "Generating…" : "Generate insights"}
          </button>
        </div>

        {!products.length ? (
          <EmptyState icon={Package} title="No active products available" description="Add or activate a product before generating product-level insights." />
        ) : !productId ? (
          <EmptyState icon={Package} title="Select a product" description="Choose a product to inspect its generated intelligence." />
        ) : (
          <>
            <div className="rg-ai-product-summary-head">
              <div className="rg-ai-product-mark"><Package size={20} /></div>
              <div><strong>{selectedProduct?.name || "Selected product"}</strong><span>{selectedProduct?.brand || selectedProduct?.category || "Product intelligence"}</span></div>
              <span className="rg-ai-window-tag">{windowDays}-day window</span>
            </div>

            <div className="rg-ai-freshness-row">
              <FreshnessBadge stale={freshness?.summary_stale ?? true} label="Summary" />
              <FreshnessBadge stale={freshness?.issues_stale ?? true} label="Issue detection" />
              <span className="rg-ai-freshness-date">Latest review: {formatDate(freshness?.latest_review_at)}</span>
            </div>

            {productLoading ? (
              <div className="rg-ai-product-skeleton"><span /><span /><span /></div>
            ) : (
              <div className="rg-ai-product-results">
                <article className="rg-ai-result-card rg-ai-summary-card">
                  <div className="rg-ai-result-title"><span className="rg-ai-result-icon is-violet"><FileText size={17} /></span><div><h3>Review summary</h3><p>AI-generated overview of customer feedback</p></div></div>
                  {productSummary ? (
                    <>
                      <p className="rg-ai-summary-text">{productSummary.summary_text}</p>
                      <div className="rg-ai-summary-split">
                        {productSummary.positive_summary && <div className="is-positive"><strong>What customers like</strong><p>{productSummary.positive_summary}</p></div>}
                        {productSummary.negative_summary && <div className="is-negative"><strong>What customers dislike</strong><p>{productSummary.negative_summary}</p></div>}
                      </div>
                      <span className="rg-ai-result-footnote">Generated from {formatNumber(productSummary.review_count)} review(s) · {productSummary.window_days}-day window</span>
                    </>
                  ) : (
                    <EmptyState icon={FileText} title="Summary not generated" description="Generate product insights to create a review summary." />
                  )}
                </article>

                <article className="rg-ai-result-card">
                  <div className="rg-ai-result-title"><span className="rg-ai-result-icon is-blue"><Layers3 size={17} /></span><div><h3>Aspect sentiment</h3><p>Feature-level customer feedback</p></div></div>
                  {aspects.length ? (
                    <div className="rg-ai-aspect-list">
                      {aspects.slice(0, 8).map((item) => {
                        const total = Number(item.mentions || 0);
                        return (
                          <div className="rg-ai-aspect-item" key={item.aspect}>
                            <div className="rg-ai-aspect-heading"><strong>{String(item.aspect).replaceAll("_", " ")}</strong><span>{formatNumber(total)} mentions</span></div>
                            <div className="rg-ai-aspect-bar">
                              <i className="is-positive" style={{ width: `${percentage(item.positive, total)}%` }} />
                              <i className="is-neutral" style={{ width: `${percentage(item.neutral, total)}%` }} />
                              <i className="is-negative" style={{ width: `${percentage(item.negative, total)}%` }} />
                            </div>
                            <div className="rg-ai-aspect-legend"><span>+ {item.positive}</span><span>• {item.neutral}</span><span>− {item.negative}</span></div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyState icon={ScanSearch} title="No aspect results yet" description="Run aspect sentiment analysis to identify product features mentioned in reviews." />
                  )}
                </article>

                <article className="rg-ai-result-card rg-ai-issues-card">
                  <div className="rg-ai-result-title"><span className="rg-ai-result-icon is-rose"><AlertTriangle size={17} /></span><div><h3>Detected product issues</h3><p>Recurring problems in customer feedback</p></div></div>
                  {issues.length ? (
                    <div className="rg-ai-issue-list">
                      {issues.map((issue) => (
                        <div className="rg-ai-issue-item" key={issue.issue_key}>
                          <div><strong>{issue.issue_name}</strong><p>{issue.description || "Recurring issue identified from customer reviews."}</p></div>
                          <div className="rg-ai-issue-meta"><span className={`rg-ai-severity is-${issue.severity}`}>{issue.severity}</span><small>{formatNumber(issue.negative_review_count)} negative</small></div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon={CheckCircle2} title="No detected issues" description="No saved product issues are available for this review window. Generate insights to refresh issue detection." />
                  )}
                </article>
              </div>
            )}
          </>
        )}
      </section>

      <footer className="rg-ai-footnote">
        <ShieldCheck size={15} />
        AI results are based on stored customer reviews and completed analysis records. Treat limited review samples as directional evidence, not definitive conclusions.
      </footer>
    </main>
  );
}
