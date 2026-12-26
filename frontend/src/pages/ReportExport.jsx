import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Package,
  RefreshCw,
  ShieldAlert,
  Star,
  TrendingUp
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./phase6.css";

const fmt = (value) => Number(value || 0).toLocaleString();

function Metric({ label, value, icon: Icon, tone, note }) {
  return <div className="rg6-stat"><span className={`rg6-stat-icon is-${tone}`}><Icon size={18}/></span><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></div>;
} 

export default function ReportExport({ organizationId: activeOrganizationId }) {
  const { organizations } = useAuth();
  const [organizationId, setOrganizationId] = useState(activeOrganizationId ? String(activeOrganizationId) : "");
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [format, setFormat] = useState("csv");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => { if (activeOrganizationId) setOrganizationId(String(activeOrganizationId)); }, [activeOrganizationId]);
  useEffect(() => { if (!organizationId && organizations.length) setOrganizationId(String(organizations[0].id)); }, [organizations, organizationId]);

  const loadReportOverview = useCallback(async () => {
    if (!organizationId) return;
    setLoading(true); setError("");
    try {
      const [productResult, analyticsResult] = await Promise.all([
        api.get("/products", { params: { organization_id: organizationId, status: "active", page: 1, page_size: 100 } }),
        api.get("/analytics/dashboard", { params: { organization_id: organizationId } }),
      ]);
      const items = productResult.data.items || [];
      setProducts(items);
      setProductId((current) => current && items.some((p) => String(p.id) === String(current)) ? current : "");
      setAnalytics(analyticsResult.data);
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to load report overview.");
    } finally { setLoading(false); }
  }, [organizationId]);

  useEffect(() => { loadReportOverview(); }, [loadReportOverview]);

  const overview = analytics?.overview || {};
  const sentiment = useMemo(() => {
    const result = { positive: 0, neutral: 0, negative: 0 };
    (analytics?.sentiment_distribution || []).forEach((row) => { if (row.sentiment in result) result[row.sentiment] = row.count; });
    return result;
  }, [analytics]);
  const sentimentTotal = Object.values(sentiment).reduce((a,b)=>a+Number(b||0),0);
  const risk = useMemo(() => {
    const result = { low: 0, medium: 0, high: 0 };
    (analytics?.risk_distribution || []).forEach((row) => { if (row.risk_level in result) result[row.risk_level] = row.count; });
    return result;
  }, [analytics]);
  const riskTotal = Object.values(risk).reduce((a,b)=>a+Number(b||0),0);

  async function downloadReport() {
    if (!productId || !organizationId || busy) return;
    setBusy(true); setError(""); setSuccess("");
    try {
      const response = await api.get(`/reports/products/${productId}`, {
        params: { organization_id: organizationId, format }, responseType: "blob",
      });
      const extension = format === "json" ? "json" : format === "pdf" ? "pdf" : "csv";
      const blob = new Blob([response.data], { type: response.headers["content-type"] || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `reviewguard-product-${productId}-report.${extension}`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSuccess("Your product report has been generated and downloaded.");
    } catch (e) {
      setError(e.response?.data?.detail || "Report export failed. Please try again.");
    } finally { setBusy(false); }
  }

  const formats = [
    { id: "csv", name: "CSV spreadsheet", description: "Review-level records for spreadsheet analysis.", icon: FileSpreadsheet, tag: "Best for analysis" },
    { id: "json", name: "JSON data", description: "Structured product, review and AI analysis data.", icon: FileJson, tag: "Best for integrations" },
    { id: "pdf", name: "PDF document", description: "Readable report with summaries and recent reviews.", icon: FileText, tag: "Best for sharing" },
  ];

  return <main className="rg6-page rg6-report-page">
    <header className="rg6-header"><div><span className="rg6-kicker">REPORTING / EXPORT CENTRE</span><h1>Reports & exports</h1><p>Review organization performance and export product-level customer feedback.</p></div><div className="rg6-header-mark"><FileText size={23}/></div></header>

    {error && <div className="rg6-alert"><AlertCircle size={17}/><span>{error}</span></div>}
    {success && <div className="rg6-success"><CheckCircle2 size={17}/><span>{success}</span></div>}

    <section className="rg6-report-stats">
      <Metric icon={Package} label="Total products" value={fmt(overview.total_products)} note="In selected organization" tone="violet"/>
      <Metric icon={FileText} label="Total reviews" value={fmt(overview.total_reviews)} note="Customer feedback records" tone="blue"/>
      <Metric icon={TrendingUp} label="Analysed reviews" value={fmt(overview.analyzed_reviews)} note={`${fmt(overview.unanalysed_reviews)} pending sentiment analysis`} tone="green"/>
      <Metric icon={ShieldAlert} label="High-risk reviews" value={fmt(overview.suspicious_reviews)} note={`${fmt(overview.total_suspicious_analyses)} risk analyses completed`} tone="rose"/>
    </section>

    <section className="rg6-panel">
      <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">ORGANIZATION SNAPSHOT</span><h2>Feedback overview</h2><p>Summary from the existing organization analytics endpoint.</p></div><button className="rg6-button rg6-secondary" onClick={loadReportOverview} disabled={loading}><RefreshCw size={14} className={loading?"rg6-spin":""}/> Refresh</button></div>
      {loading && !analytics ? <div className="rg6-loading-lines"><i/><i/><i/></div> : <div className="rg6-report-overview-grid">
        <div className="rg6-report-block"><h3>Sentiment distribution</h3><p>Completed sentiment analyses</p>{sentimentTotal ? <><div className="rg6-stacked"><i className="is-positive" style={{width:`${sentiment.positive/sentimentTotal*100}%`}}/><i className="is-neutral" style={{width:`${sentiment.neutral/sentimentTotal*100}%`}}/><i className="is-negative" style={{width:`${sentiment.negative/sentimentTotal*100}%`}}/></div><div className="rg6-legend"><span><i className="is-positive"/> Positive <b>{fmt(sentiment.positive)}</b></span><span><i className="is-neutral"/> Neutral <b>{fmt(sentiment.neutral)}</b></span><span><i className="is-negative"/> Negative <b>{fmt(sentiment.negative)}</b></span></div></> : <div className="rg6-no-data">No completed sentiment analyses yet.</div>}</div>
        <div className="rg6-report-block"><h3>Risk distribution</h3><p>Completed suspicious-review analyses</p>{riskTotal ? <><div className="rg6-risk-summary">{["low","medium","high"].map((level)=><div key={level}><span className={`rg6-risk-dot is-${level}`}/><small>{level} risk</small><strong>{fmt(risk[level])}</strong></div>)}</div><div className="rg6-stacked"><i className="is-low" style={{width:`${risk.low/riskTotal*100}%`}}/><i className="is-medium" style={{width:`${risk.medium/riskTotal*100}%`}}/><i className="is-high" style={{width:`${risk.high/riskTotal*100}%`}}/></div></> : <div className="rg6-no-data">No completed risk analyses yet.</div>}</div>
      </div>}
    </section>

    <section className="rg6-panel">
      <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">PRODUCT REPORT BUILDER</span><h2>Export a product report</h2><p>Choose a product and file format to download its review records and available AI analysis.</p></div></div>
      <div className="rg6-export-form">
        <label className="rg6-field"><span>Workspace</span><select value={organizationId} onChange={(e)=>setOrganizationId(e.target.value)}>{organizations.map((org)=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
        <label className="rg6-field"><span>Product</span><select value={productId} onChange={(e)=>setProductId(e.target.value)} disabled={!products.length}><option value="">Select a product</option>{products.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <div className="rg6-format-heading"><strong>Choose export format</strong><span>One file per export</span></div>
      <div className="rg6-format-grid">{formats.map((item)=>{const Icon=item.icon; const active=format===item.id; return <button type="button" key={item.id} className={`rg6-format-card ${active?"is-active":""}`} onClick={()=>setFormat(item.id)}><span className="rg6-format-icon"><Icon size={21}/></span><span className="rg6-format-copy"><strong>{item.name}</strong><small>{item.description}</small><em>{item.tag}</em></span><span className="rg6-format-radio">{active&&<Check size={13}/>}</span></button>;})}</div>
      <div className="rg6-export-footer"><p>CSV and JSON include up to 5,000 of the most recent reviews. PDF displays up to 100 reviews. Missing AI analysis remains blank rather than being inferred.</p><button className="rg6-button rg6-primary" onClick={downloadReport} disabled={!productId || busy}><Download size={16}/>{busy?"Preparing report…":"Download report"}</button></div>
    </section>

    <section className="rg6-panel">
      <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">PRODUCT PERFORMANCE</span><h2>Top products by review volume</h2><p>Based on the existing dashboard analytics result.</p></div></div>
      {analytics?.product_performance?.length ? <div className="rg6-performance-list">{analytics.product_performance.map((item,index)=>{const max=Math.max(...analytics.product_performance.map((p)=>p.review_count||0),1);return <div className="rg6-performance-row" key={item.product_id}><span className="rg6-rank">{String(index+1).padStart(2,"0")}</span><div className="rg6-performance-main"><strong>{item.product_name}</strong><div className="rg6-track"><i className="is-violet" style={{width:`${(item.review_count/max)*100}%`}}/></div></div><b>{fmt(item.review_count)} <small>reviews</small></b></div>;})}</div> : <div className="rg6-no-data">No product performance data available yet.</div>}
    </section>
    <div className="rg6-report-footnote"><ShieldAlert size={15}/> Exported reports contain stored review data and completed analysis only. Review summaries and issue findings may be stale; check AI Insights before making decisions.</div>
  </main>;
}
