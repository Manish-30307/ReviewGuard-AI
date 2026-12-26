
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  getDashboardAnalytics,
  uploadReviewsCSV,
} from "../services/analyticsService";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
} from "recharts";

import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  Layers3,
  MessageSquareText,
  Package,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  UploadCloud,
  X,
} from "lucide-react";

import { motion, AnimatePresence } from "framer-motion";

// import { useTheme } from "../context/ThemeContext";

/* ==========================================
   CONSTANTS
========================================== */

const SENTIMENT_COLORS = {
  positive: "#16b98a",
  negative: "#f06476",
  neutral: "#e9ae45",
};

const RISK_COLORS = {
  low: "#16b98a",
  medium: "#e9ae45",
  high: "#f06476",
};

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "12px",
  color: "var(--text-primary)",
  boxShadow: "var(--shadow-md)",
  fontSize: "12px",
};

/* ==========================================
   FORMATTERS
========================================== */

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getSeverityClass(severity) {
  const value = String(severity || "").toLowerCase();

  if (value === "high") return "dashboard-severity-high";
  if (value === "medium") return "dashboard-severity-medium";

  return "dashboard-severity-low";
}

/* ==========================================
   REUSABLE SECTION HEADER
========================================== */

function SectionHeading({
  icon: Icon,
  title,
  subtitle,
  action,
}) {
  return (
    <div className="dashboard-section-heading">
      <div className="dashboard-section-title-group">
        {Icon && (
          <div className="dashboard-section-icon">
            <Icon size={19} />
          </div>
        )}

        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      {action}
    </div>
  );
}

/* ==========================================
   KPI CARD
========================================== */

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
  index,
}) {
  const toneClass = `dashboard-stat-${tone}`;

  return (
    <motion.article
      className={`dashboard-stat-card ${toneClass}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.35,
        delay: index * 0.07,
      }}
      whileHover={{
        y: -4,
        transition: { duration: 0.18 },
      }}
    >
      <div className="dashboard-stat-top">
        <span className="dashboard-stat-title">{title}</span>

        <div className="dashboard-stat-icon">
          <Icon size={20} strokeWidth={1.9} />
        </div>
      </div>

      <div className="dashboard-stat-value">
        {formatNumber(value)}
      </div>

      <div className="dashboard-stat-description">
        {description}
      </div>
    </motion.article>
  );
}

/* ==========================================
   LOADING SKELETON
========================================== */

function DashboardSkeleton() {
  return (
    <div className="dashboard-page">
      <div className="dashboard-skeleton dashboard-skeleton-heading" />

      <div className="dashboard-stats-grid">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="dashboard-skeleton dashboard-skeleton-card"
          />
        ))}
      </div>

      <div className="dashboard-charts-grid">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="dashboard-skeleton dashboard-skeleton-chart"
          />
        ))}
      </div>

      <div className="dashboard-skeleton dashboard-skeleton-chart" />
      <div className="dashboard-skeleton dashboard-skeleton-chart" />
    </div>
  );
}

/* ==========================================
   EMPTY STATE
========================================== */

function ChartEmptyState({ message }) {
  return (
    <div className="dashboard-empty-chart">
      <div className="dashboard-empty-icon">
        <BarChart3 size={25} />
      </div>

      <p>{message}</p>
    </div>
  );
}

/* ==========================================
   CSV IMPORT COMPONENT
========================================== */

function CSVUpload({ organizationId, onImported }) {
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  function selectFile(selectedFile) {
    setError("");
    setResult(null);

    if (!selectedFile) return;

    const isCSV =
      selectedFile.name.toLowerCase().endsWith(".csv") ||
      selectedFile.type === "text/csv";

    if (!isCSV) {
      setFile(null);
      setError("Please select a valid CSV file.");
      return;
    }

    setFile(selectedFile);
  }

  async function handleUpload(event) {
    event.preventDefault();

    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await uploadReviewsCSV(
        organizationId,
        file
      );

      setResult(response);
      setFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      if (onImported) {
        await onImported();
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "CSV upload failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="dashboard-panel dashboard-import-panel">
      <SectionHeading
        icon={FileSpreadsheet}
        title="Import customer reviews"
        subtitle="Add reviews to your workspace using a CSV file."
      />

      <form onSubmit={handleUpload}>
        <div
          className={`dashboard-upload-zone ${
            dragging ? "dashboard-upload-dragging" : ""
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            selectFile(event.dataTransfer.files?.[0]);
          }}
        >
          <div className="dashboard-upload-icon">
            <UploadCloud size={29} />
          </div>

          <h3>Drop your CSV file here</h3>

          <p>
            Or browse your computer to select a file.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="dashboard-file-input"
            onChange={(event) =>
              selectFile(event.target.files?.[0])
            }
          />

          <button
            type="button"
            className="dashboard-browse-button"
            onClick={() => inputRef.current?.click()}
          >
            Browse files
          </button>

          <span className="dashboard-upload-hint">
            CSV files only
          </span>
        </div>

        {file && (
          <div className="dashboard-selected-file">
            <div className="dashboard-selected-file-icon">
              <FileSpreadsheet size={20} />
            </div>

            <div className="dashboard-selected-file-details">
              <strong>{file.name}</strong>
              <span>
                {(file.size / 1024).toFixed(1)} KB
              </span>
            </div>

            <button
              type="button"
              className="dashboard-remove-file"
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              aria-label="Remove selected file"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {error && (
          <div className="dashboard-upload-error" role="alert">
            <AlertTriangle size={17} />
            {error}
          </div>
        )}

        <div className="dashboard-upload-footer">
          <p>
            Uploading reviews will update your workspace analytics.
          </p>

          <button
            type="submit"
            disabled={!file || loading}
            className="app-button-primary"
          >
            {loading ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <ArrowDownToLine size={16} />
                Upload reviews
              </>
            )}
          </button>
        </div>
      </form>

      <AnimatePresence>
        {result && (
          <motion.div
            className="dashboard-import-result"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="dashboard-import-result-heading">
              <CheckCircle2 size={20} />
              <strong>Import completed</strong>
            </div>

            <div className="dashboard-import-result-grid">
              <div>
                <span>Total rows</span>
                <strong>{formatNumber(result.total_rows)}</strong>
              </div>

              <div>
                <span>Successful</span>
                <strong className="dashboard-result-success">
                  {formatNumber(result.successful_rows)}
                </strong>
              </div>

              <div>
                <span>Failed</span>
                <strong className="dashboard-result-danger">
                  {formatNumber(result.failed_rows)}
                </strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{result.status || "Completed"}</strong>
              </div>
            </div>

            {result.errors?.length > 0 && (
              <div className="dashboard-import-errors">
                <strong>Rows that could not be imported</strong>

                {result.errors.map((item, index) => (
                  <p key={`${item.row}-${index}`}>
                    Row {item.row}: {item.error}
                  </p>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ==========================================
   MAIN DASHBOARD
========================================== */

export default function Dashboard({ organizationId }) {
  // const { theme } = useTheme();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");


  const fetchAnalytics = useCallback(async (isRefresh = false) => {
    if (!organizationId) {
      setData(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await getDashboardAnalytics(
        organizationId
      );

      setData(response);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load dashboard analytics."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchAnalytics();

    // The callback depends on the selected workspace.
  }, [fetchAnalytics]);

  const overview = data?.overview || {};

  const sentimentData = useMemo(
    () =>
      (data?.sentiment_distribution || []).filter(
        (item) => Number(item.count) > 0
      ),
    [data]
  );

  const riskData = useMemo(
    () => data?.risk_distribution || [],
    [data]
  );

  const reviewTrends = useMemo(
    () => data?.review_trends || [],
    [data]
  );

  const productPerformance = useMemo(
    () => data?.product_performance || [],
    [data]
  );

  const topIssues = useMemo(
    () => data?.top_issues || [],
    [data]
  );

  const analyzedPercentage =
    Number(overview.total_reviews) > 0
      ? Math.min(
          100,
          (Number(overview.analyzed_reviews || 0) /
            Number(overview.total_reviews)) *
            100
        )
      : 0;

  if (!organizationId) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-panel dashboard-no-workspace">
          <div className="dashboard-empty-icon">
            <Layers3 size={30} />
          </div>

          <h2>Select a workspace</h2>

          <p>
            Choose an organization from the top navigation
            to view its business analytics.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-panel dashboard-error-panel">
          <div className="dashboard-error-icon">
            <AlertTriangle size={25} />
          </div>

          <h2>Unable to load analytics</h2>
          <p>{error}</p>

          <button
            className="app-button-primary"
            onClick={() => fetchAnalytics()}
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">

      {/* WELCOME HEADER */}

      <motion.section
        className="dashboard-welcome"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="dashboard-welcome-content">
          <div className="dashboard-eyebrow">
            <Sparkles size={14} />
            BUSINESS INTELLIGENCE
          </div>

          <h1>
            Your business, <span>at a glance.</span>
          </h1>

          <p>
            Monitor customer sentiment, discover product
            problems and understand what your customers think.
          </p>
        </div>

        <div className="dashboard-welcome-actions">
          <button
            className="dashboard-refresh-button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh data"}
          </button>
        </div>
      </motion.section>

      {/* NON-BLOCKING ERROR */}

      {error && data && (
        <div className="dashboard-inline-error" role="alert">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {/* KPI CARDS */}

      <section className="dashboard-stats-grid">
        <StatCard
          title="Total Products"
          value={overview.total_products}
          description="Products in your workspace"
          icon={Package}
          tone="purple"
          index={0}
        />

        <StatCard
          title="Total Reviews"
          value={overview.total_reviews}
          description="Customer reviews collected"
          icon={MessageSquareText}
          tone="blue"
          index={1}
        />

        <StatCard
          title="Analysed Reviews"
          value={overview.analyzed_reviews}
          description="Completed sentiment analyses"
          icon={Activity}
          tone="green"
          index={2}
        />

        <StatCard
          title="High-Risk Reviews"
          value={overview.suspicious_reviews}
          description="Reviews classified as high risk"
          icon={ShieldAlert}
          tone="red"
          index={3}
        />
      </section>

      {/* ANALYSIS COVERAGE */}

      <motion.section
        className="dashboard-panel dashboard-coverage-panel"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <div className="dashboard-coverage-heading">
          <div>
            <div className="dashboard-coverage-title">
              <TrendingUp size={19} />
              Review analysis coverage
            </div>

            <p>
              Percentage of reviews with completed sentiment analysis.
            </p>
          </div>

          <strong>{analyzedPercentage.toFixed(1)}%</strong>
        </div>

        <div className="dashboard-progress-track">
          <motion.div
            className="dashboard-progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${analyzedPercentage}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </div>

        <div className="dashboard-coverage-footer">
          <span>
            {formatNumber(overview.analyzed_reviews)} analysed
          </span>

          <span>
            {formatNumber(
              overview.unanalysed_reviews ??
              Math.max(
                Number(overview.total_reviews || 0) -
                Number(overview.analyzed_reviews || 0),
                0
              )
            )}{" "}
            pending analysis
          </span>
        </div>
      </motion.section>

      {/* SENTIMENT + RISK CHARTS */}

      <section className="dashboard-charts-grid">

        {/* SENTIMENT */}

        <motion.article
          className="dashboard-panel dashboard-chart-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <SectionHeading
            icon={Activity}
            title="Customer sentiment"
            subtitle="Distribution of completed sentiment analyses."
          />

          {sentimentData.length > 0 ? (
            <div className="dashboard-pie-wrapper">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sentimentData}
                    dataKey="count"
                    nameKey="sentiment"
                    cx="50%"
                    cy="50%"
                    innerRadius={67}
                    outerRadius={94}
                    paddingAngle={4}
                    cornerRadius={5}
                    stroke="none"
                    animationDuration={900}
                  >
                    {sentimentData.map((item) => (
                      <Cell
                        key={item.sentiment}
                        fill={
                          SENTIMENT_COLORS[item.sentiment] ||
                          "#858ba0"
                        }
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(value, name) => [
                      formatNumber(value),
                      String(name).charAt(0).toUpperCase() +
                        String(name).slice(1),
                    ]}
                  />

                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    iconSize={8}
                    formatter={(value) => (
                      <span className="dashboard-chart-legend">
                        {String(value).charAt(0).toUpperCase() +
                          String(value).slice(1)}
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="dashboard-pie-center">
                <strong>{formatNumber(overview.analyzed_reviews)}</strong>
                <span>Analysed</span>
              </div>
            </div>
          ) : (
            <ChartEmptyState message="No completed sentiment analyses are available yet." />
          )}

          <div className="dashboard-sentiment-list">
            {["positive", "neutral", "negative"].map((sentiment) => {
              const item = sentimentData.find(
                (entry) => entry.sentiment === sentiment
              );

              return (
                <div
                  className="dashboard-sentiment-item"
                  key={sentiment}
                >
                  <span
                    className="dashboard-sentiment-dot"
                    style={{
                      background: SENTIMENT_COLORS[sentiment],
                    }}
                  />

                  <span className="dashboard-sentiment-name">
                    {sentiment}
                  </span>

                  <strong>
                    {formatNumber(item?.count || 0)}
                  </strong>

                  <span>
                    {Number(item?.percentage || 0).toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </motion.article>

        {/* RISK */}

        <motion.article
          className="dashboard-panel dashboard-chart-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.27 }}
        >
          <SectionHeading
            icon={ShieldAlert}
            title="Suspicious review risk"
            subtitle="Distribution of completed risk assessments."
          />

          <div className="dashboard-bar-chart">
            {riskData.some((item) => Number(item.count) > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={riskData}
                  margin={{
                    top: 15,
                    right: 12,
                    left: -18,
                    bottom: 4,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />

                  <XAxis
                    dataKey="risk_level"
                    tick={{
                      fill: "var(--text-secondary)",
                      fontSize: 11,
                    }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) =>
                      String(value).charAt(0).toUpperCase() +
                      String(value).slice(1)
                    }
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fill: "var(--text-muted)",
                      fontSize: 10,
                    }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    cursor={{
                      fill: "var(--bg-tertiary)",
                    }}
                    formatter={(value) => [
                      formatNumber(value),
                      "Reviews",
                    ]}
                  />

                  <Bar
                    dataKey="count"
                    radius={[7, 7, 0, 0]}
                    maxBarSize={52}
                    animationDuration={850}
                  >
                    {riskData.map((item) => (
                      <Cell
                        key={item.risk_level}
                        fill={
                          RISK_COLORS[item.risk_level] ||
                          "#858ba0"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState message="No completed risk assessments are available yet." />
            )}
          </div>

          <div className="dashboard-risk-summary">
            {["low", "medium", "high"].map((level) => {
              const item = riskData.find(
                (entry) => entry.risk_level === level
              );

              return (
                <div
                  className="dashboard-risk-item"
                  key={level}
                >
                  <span
                    className="dashboard-sentiment-dot"
                    style={{ background: RISK_COLORS[level] }}
                  />

                  <span>{level} risk</span>

                  <strong>
                    {formatNumber(item?.count || 0)}
                  </strong>
                </div>
              );
            })}
          </div>
        </motion.article>
      </section>

      {/* REVIEW TRENDS */}

      <motion.section
        className="dashboard-panel dashboard-trend-panel"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.32 }}
      >
        <SectionHeading
          icon={TrendingUp}
          title="Review activity"
          subtitle="Customer reviews created over the last 30 days."
        />

        <div className="dashboard-trend-chart">
          {reviewTrends.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={reviewTrends}
                margin={{
                  top: 15,
                  right: 15,
                  left: -18,
                  bottom: 4,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />

                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  tick={{
                    fill: "var(--text-secondary)",
                    fontSize: 10,
                  }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={25}
                />

                <YAxis
                  allowDecimals={false}
                  tick={{
                    fill: "var(--text-muted)",
                    fontSize: 10,
                  }}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelFormatter={(value) =>
                    formatDate(value)
                  }
                  formatter={(value) => [
                    formatNumber(value),
                    "Reviews",
                  ]}
                />

                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#8170f5"
                  strokeWidth={3}
                  dot={false}
                  activeDot={{
                    r: 6,
                    stroke: "var(--surface)",
                    strokeWidth: 3,
                  }}
                  animationDuration={1000}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <ChartEmptyState message="No review activity found in the last 30 days." />
          )}
        </div>
      </motion.section>

      {/* PRODUCT PERFORMANCE */}

      <motion.section
        className="dashboard-panel"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.37 }}
      >
        <SectionHeading
          icon={Package}
          title="Product performance"
          subtitle="Your top products ranked by customer review volume."
        />

        {productPerformance.length > 0 ? (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Product ID</th>
                  <th>Review count</th>
                  <th>Share of reviews</th>
                </tr>
              </thead>

              <tbody>
                {productPerformance.map((product, index) => {
                  const totalReviews = Number(
                    overview.total_reviews || 0
                  );

                  const share = totalReviews > 0
                    ? (
                        (Number(product.review_count || 0) /
                          totalReviews) *
                        100
                      )
                    : 0;

                  return (
                    <tr key={product.product_id}>
                      <td>
                        <div className="dashboard-product-name">
                          <div className="dashboard-product-rank">
                            {index + 1}
                          </div>

                          <strong>{product.product_name}</strong>
                        </div>
                      </td>

                      <td>
                        <span className="dashboard-table-muted">
                          #{product.product_id}
                        </span>
                      </td>

                      <td>
                        <strong>
                          {formatNumber(product.review_count)}
                        </strong>
                      </td>

                      <td>
                        <div className="dashboard-share-cell">
                          <div className="dashboard-share-track">
                            <div
                              className="dashboard-share-fill"
                              style={{
                                width: `${Math.min(share, 100)}%`,
                              }}
                            />
                          </div>

                          <span>{share.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ChartEmptyState message="No product performance data is available yet." />
        )}
      </motion.section>

      {/* FREQUENTLY REPORTED ISSUES */}

      <motion.section
        className="dashboard-panel"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42 }}
      >
        <SectionHeading
          icon={AlertTriangle}
          title="Frequently reported product problems"
          subtitle="Issues identified from negative customer feedback."
        />

        {topIssues.length > 0 ? (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Reported problem</th>
                  <th>Reviews</th>
                  <th>Negative mentions</th>
                  <th>Severity</th>
                </tr>
              </thead>

              <tbody>
                {topIssues.map((issue, index) => (
                  <tr
                    key={`${issue.product_id}-${issue.issue_name}-${index}`}
                  >
                    <td>
                      <strong>{issue.product_name}</strong>
                    </td>

                    <td>{issue.issue_name}</td>

                    <td>
                      {formatNumber(issue.review_count)}
                    </td>

                    <td>
                      {formatNumber(issue.negative_review_count)}
                    </td>

                    <td>
                      <span
                        className={`dashboard-severity-badge ${
                          getSeverityClass(issue.severity)
                        }`}
                      >
                        <span />
                        {issue.severity || "Low"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ChartEmptyState message="No frequently reported product problems have been generated yet." />
        )}
      </motion.section>

      {/* CSV UPLOAD */}

      <CSVUpload
        organizationId={organizationId}
        onImported={() => fetchAnalytics(true)}
      />

      {/* FOOTER NOTE */}

      <div className="dashboard-footer-note">
        <div>
          <Clock3 size={15} />
          Analytics are based on the data currently available in your workspace.
        </div>

        <span>
          <Star size={14} />
          Powered by ReviewGuard AI
        </span>
      </div>
    </div>
  );
}
