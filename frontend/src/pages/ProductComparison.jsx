import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle, ArrowLeftRight, BarChart3, Check, CircleHelp,
  Package, RefreshCw, ShieldAlert, Sparkles, Star, TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { compareProducts } from "../services/comparisonService";
import { calculateCoverage, clampPercentage, formatPercentage } from "../utils/comparisonMetrics";
import "./phase6.css";

const pct = formatPercentage;
const number = (value) => Number(value || 0).toLocaleString();

function MetricBar({ label, value, tone = "positive" }) {
  const safe = clampPercentage(value);
  return (
    <div className="rg6-metric">
      <div><span>{label}</span><strong>{pct(safe)}</strong></div>
      <div className="rg6-track"><i className={`is-${tone}`} style={{ width: `${safe}%` }} /></div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, tone }) {
  return <div className="rg6-stat">
    <span className={`rg6-stat-icon is-${tone}`}><Icon size={18}/></span>
    <div><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>
  </div>;
}

function ProductCard({ product }) {
  const coverage = calculateCoverage(product.analyzed_reviews, product.total_reviews);
  return (
    <article className="rg6-product-card">
      <div className="rg6-product-card-head">
        <div className="rg6-product-symbol"><Package size={19}/></div>
        <div className="rg6-product-card-name"><h3>{product.name}</h3><p>{product.brand || product.category || "Product"}</p></div>
      </div>
      <div className="rg6-product-stats">
        <div><span>Average rating</span><strong>{product.average_rating == null ? "—" : Number(product.average_rating).toFixed(2)}<small>/5</small></strong></div>
        <div><span>Total reviews</span><strong>{number(product.total_reviews)}</strong></div>
      </div>
      <div className="rg6-coverage">
        <div><span>Analysis coverage</span><strong>{pct(product.analysis_coverage_percentage)}</strong></div>
        <div className="rg6-track"><i className="is-violet" style={{width:`${coverage}%`}}/></div>
        <small>{number(product.analyzed_reviews)} of {number(product.total_reviews)} reviews analysed</small>
      </div>
      <div className="rg6-card-subtitle">Sentiment distribution</div>
      <div className="rg6-bars">
        <MetricBar label="Positive" value={product.sentiment?.percentages?.positive} tone="positive"/>
        <MetricBar label="Neutral" value={product.sentiment?.percentages?.neutral} tone="neutral"/>
        <MetricBar label="Negative" value={product.sentiment?.percentages?.negative} tone="negative"/>
      </div>
      <div className="rg6-risk-strip">
        <span><i className="is-low"/> Low {number(product.risk_counts?.low)}</span>
        <span><i className="is-medium"/> Medium {number(product.risk_counts?.medium)}</span>
        <span><i className="is-high"/> High {number(product.risk_counts?.high)}</span>
      </div>
      {product.insights_stale && <div className="rg6-stale-note"><CircleHelp size={13}/> Product insights may be outdated. Refresh them from AI Insights.</div>}
    </article>
  );
}

export default function ProductComparison({ organizationId: activeOrganizationId }) {
  const { organizations } = useAuth();
  const [organizationId, setOrganizationId] = useState(activeOrganizationId ? String(activeOrganizationId) : "");
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    if (activeOrganizationId) setOrganizationId(String(activeOrganizationId));
  }, [activeOrganizationId]);

  useEffect(() => {
    if (!organizationId && organizations.length) setOrganizationId(String(organizations[0].id));
  }, [organizations, organizationId]);

  useEffect(() => {
    if (!organizationId) { setProducts([]); setSelected([]); setComparison(null); return; }
    let alive = true;
    setLoadingProducts(true); setError(""); setProducts([]); setSelected([]); setComparison(null); setHasLoaded(false);
    api.get("/products", { params: { organization_id: organizationId, status: "active", page: 1, page_size: 100 } })
      .then(({data}) => { if (alive) setProducts(data.items || []); })
      .catch((err) => { if (alive) setError(err.response?.data?.detail || "Unable to load active products."); })
      .finally(() => { if (alive) setLoadingProducts(false); });
    return () => { alive = false; };
  }, [organizationId]);

  const selectedProducts = useMemo(() => products.filter((p) => selected.includes(p.id)), [products, selected]);
  const aspectNames = useMemo(() => [...new Set((comparison?.products || []).flatMap((p) => (p.aspects || []).map((a) => a.aspect)))].sort(), [comparison]);

  function toggleProduct(id) {
    setSelected((current) => current.includes(id) ? current.filter((v) => v !== id) : current.length < 4 ? [...current, id] : current);
    setComparison(null); setHasLoaded(false);
  }

  async function runComparison() {
    if (selected.length < 2 || loading) return;
    setLoading(true); setError(""); setComparison(null);
    try {
      const result = await compareProducts(selected, Number(organizationId));
      setComparison(result); setHasLoaded(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Comparison failed. Please try again.");
    } finally { setLoading(false); }
  }

  const totalReviews = comparison?.products?.reduce((sum, p) => sum + Number(p.total_reviews || 0), 0) || 0;
  const avgCoverage = comparison?.products?.length
    ? comparison.products.reduce((sum, p) => sum + Number(p.analysis_coverage_percentage || 0), 0) / comparison.products.length : 0;
  const highRisk = comparison?.products?.reduce((sum, p) => sum + Number(p.risk_counts?.high || 0), 0) || 0;

  return <main className="rg6-page">
    <header className="rg6-header">
      <div><span className="rg6-kicker">PRODUCT INTELLIGENCE / BENCHMARKING</span><h1>Product comparison</h1><p>Compare review performance, sentiment, risk and product feedback side by side.</p></div>
      <div className="rg6-header-mark"><ArrowLeftRight size={23}/></div>
    </header>

    <section className="rg6-panel rg6-selector-panel">
      <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">BUILD A COMPARISON</span><h2>Select products</h2><p>Choose between two and four active products from the same workspace.</p></div><span className="rg6-selected-count">{selected.length} / 4 selected</span></div>
      <label className="rg6-field"><span>Workspace</span><select value={organizationId} onChange={(e)=>setOrganizationId(e.target.value)} disabled={loadingProducts || loading}>{organizations.map((org)=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
      {loadingProducts ? <div className="rg6-loading-lines"><i/><i/><i/></div> : products.length ? <div className="rg6-product-picker">
        {products.map((product)=> {
          const checked = selected.includes(product.id);
          const disabled = !checked && selected.length >= 4;
          return <label key={product.id} className={`rg6-picker-item ${checked?"is-selected":""} ${disabled?"is-disabled":""}`}>
            <input type="checkbox" checked={checked} disabled={disabled || loading} onChange={()=>toggleProduct(product.id)}/>
            <span className="rg6-picker-check">{checked && <Check size={13}/>}</span>
            <span className="rg6-picker-copy"><strong>{product.name}</strong><small>{product.brand || product.category || "Product"}</small></span>
            {checked && <span className="rg6-picker-tag">Selected</span>}
          </label>;
        })}
      </div> : <div className="rg6-empty"><Package size={22}/><strong>No active products found</strong><p>Add or activate products before comparing them.</p></div>}
      <div className="rg6-selector-footer">
        <span>{selectedProducts.length ? selectedProducts.map((p)=>p.name).join(" · ") : "Select at least two products to begin."}</span>
        <button className="rg6-button rg6-primary" onClick={runComparison} disabled={selected.length<2 || loading || loadingProducts}>
          {loading ? <RefreshCw size={15} className="rg6-spin"/> : <BarChart3 size={15}/>} {loading ? "Comparing…" : "Compare products"}
        </button>
      </div>
    </section>

    {error && <div className="rg6-alert"><AlertCircle size={17}/><span>{error}</span></div>}

    {comparison && <>
      <section className="rg6-summary-grid">
        <Stat icon={Package} label="Products compared" value={comparison.comparison_count} hint="Selected active products" tone="violet"/>
        <Stat icon={BarChart3} label="Combined reviews" value={number(totalReviews)} hint="Across selected products" tone="blue"/>
        <Stat icon={TrendingUp} label="Average analysis coverage" value={pct(avgCoverage)} hint="Mean coverage across products" tone="green"/>
        <Stat icon={ShieldAlert} label="High-risk reviews" value={number(highRisk)} hint="Completed high-risk analyses" tone="rose"/>
      </section>

      <section className="rg6-panel">
        <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">SIDE-BY-SIDE PERFORMANCE</span><h2>Product scorecards</h2><p>Review volume, average rating, analysis coverage, sentiment and assessed risk.</p></div><span className="rg6-result-tag"><Check size={13}/> Comparison ready</span></div>
        <div className="rg6-scorecard-grid">{comparison.products.map((product)=><ProductCard key={product.id} product={product}/>)}</div>
      </section>

      <section className="rg6-panel">
        <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">FEATURE-LEVEL FEEDBACK</span><h2>Aspect sentiment comparison</h2><p>Compare positive and negative feedback for product features. Only completed aspect analyses are counted.</p></div></div>
        {aspectNames.length ? <div className="rg6-aspect-list">{aspectNames.map((aspect)=><div className="rg6-aspect-row" key={aspect}>
          <h3>{String(aspect).replaceAll("_"," ")}</h3>
          <div className="rg6-aspect-products">{comparison.products.map((product)=>{
            const metric=(product.aspects||[]).find((a)=>a.aspect===aspect);
            return <div className="rg6-aspect-product" key={product.id}><div><strong>{product.name}</strong><span>{metric ? `${number(metric.total)} mentions` : "No analysis"}</span></div>
              {metric ? <><MetricBar label="Positive" value={metric.positive_percentage} tone="positive"/><MetricBar label="Negative" value={metric.negative_percentage} tone="negative"/></> : <p className="rg6-no-data">No completed aspect analysis available.</p>}
            </div>;
          })}</div>
        </div>)}</div> : <div className="rg6-empty"><Sparkles size={22}/><strong>No aspect analyses available</strong><p>Run aspect sentiment analysis in AI Insights to populate this comparison.</p></div>}
      </section>

      <section className="rg6-panel">
        <div className="rg6-panel-heading"><div><span className="rg6-eyebrow">CUSTOMER PAIN POINTS</span><h2>Recurring issues & review summaries</h2><p>Review the most frequently reported issues and existing generated summaries.</p></div></div>
        <div className="rg6-detail-grid">{comparison.products.map((product)=><article className="rg6-detail-card" key={product.id}>
          <h3>{product.name}</h3>
          <div className="rg6-detail-section"><strong>Recurring issues</strong>
            {product.top_issues?.length ? product.top_issues.map((issue)=><div className="rg6-issue" key={issue.name}><div><b>{issue.name}</b><small>{number(issue.negative_review_count)} negative / {number(issue.review_count)} reviews</small></div><span className={`rg6-severity is-${String(issue.severity||"").toLowerCase()}`}>{issue.severity}</span></div>) : <p className="rg6-no-data">No saved issue data available.</p>}
          </div>
          <div className="rg6-detail-section"><strong>Review summary</strong>
            {product.summary ? <div className="rg6-summary-copy"><p><b>Overall</b>{product.summary.overall || "Not available"}</p><p><b>Positive</b>{product.summary.positive || "Not available"}</p><p><b>Negative</b>{product.summary.negative || "Not available"}</p></div> : <p className="rg6-no-data">Insights have not been generated.</p>}
            {product.insights_stale && <span className="rg6-stale-note"><CircleHelp size={13}/> Summary may be outdated. Refresh in AI Insights.</span>}
          </div>
        </article>)}</div>
      </section>
      <section className="rg6-notes"><strong>How to interpret this comparison</strong><ul>{(comparison.notes||[]).map((note,i)=><li key={i}>{note}</li>)}</ul></section>
    </>}

    {!comparison && hasLoaded && <div className="rg6-empty"><Star size={22}/><strong>No comparison results</strong><p>Choose products and run the comparison again.</p></div>}
    {!comparison && !hasLoaded && !error && <div className="rg6-empty rg6-empty-large"><ArrowLeftRight size={25}/><strong>Your comparison will appear here</strong><p>Select two to four products above to compare their customer feedback and AI analysis.</p></div>}
  </main>;
}
