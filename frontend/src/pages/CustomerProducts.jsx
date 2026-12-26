import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Package,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import api from "../services/api";
import "./Phase8.css";
import "./SampleData.css";

export default function CustomerProducts() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/products", {
          params: { search: search.trim() || undefined, page, page_size: 24 },
        });
        if (active) {
          setItems(data.items || []);
          setTotal(data.total ?? null);
        }
      } catch (err) {
        if (active)
          setError(err.response?.data?.detail || "Unable to load products.");
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, page]);
  function changeSearch(value) {
    setSearch(value);
    setPage(1);
  }
  return (
    <main className="rg8-page">
      <section className="rg8-discover-hero">
        <div className="rg8-hero-copy">
          <span className="rg8-eyebrow">
            <Sparkles size={13} /> CUSTOMER DISCOVERY
          </span>
          <h1>
            Find products.
            <br />
            <em>Know what customers think.</em>
          </h1>
          <p>
            Explore real customer feedback, product sentiment and AI-powered
            insights before making your decision.
          </p>
        </div>
        <div className="rg8-hero-art">
          <div className="rg8-orbit rg8-orbit-one" />
          <div className="rg8-orbit rg8-orbit-two" />
          <div className="rg8-hero-cube">
            <Package size={43} />
          </div>
          <span className="rg8-float rg8-float-top">
            <Star size={13} fill="currentColor" /> Real reviews
          </span>
          <span className="rg8-float rg8-float-bottom">
            <Sparkles size={13} /> AI insights
          </span>
        </div>
      </section>
      <section className="rg8-catalog-head">
        <div>
          <span className="rg8-eyebrow">EXPLORE CATALOGUE</span>
          <h2>Products</h2>
          <p>Search by product name, brand or category.</p>
        </div>
        <span className="rg8-count-pill">
          {total == null ? items.length : total} products
        </span>
      </section>
      <div className="rg8-searchbar">
        <Search size={18} />
        <input
          value={search}
          onChange={(e) => changeSearch(e.target.value)}
          placeholder="Search products, brands or categories..."
          aria-label="Search products"
        />
        {search && (
          <button onClick={() => changeSearch("")} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
        <span className="rg8-search-shortcut">
          <SlidersHorizontal size={14} /> Search
        </span>
      </div>
      {error && <div className="rg8-alert is-error">{error}</div>}
      {loading ? (
        <div className="rg8-product-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="rg8-product-skeleton" key={i}>
              <i />
              <b />
              <span />
              <span />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rg8-empty">
          <Package size={28} />
          <h3>No products found</h3>
          <p>Try another search term or clear your search.</p>
        </div>
      ) : (
        <div className="rg8-product-grid">
          {items.map((product, index) => (
            <article
              className="rg8-product-card"
              key={product.id}
              style={{ animationDelay: `${index * 35}ms` }}
            >
              <Link
                to={`/customer/products/${product.id}`}
                className="rg8-product-image"
              >
                {product.image_url ? (
                  <img src={product.image_url} alt={product.name} />
                ) : (
                  <div className="rg8-product-placeholder">
                    <Package size={42} />
                  </div>
                )}
                <span className="rg8-image-label">
                  Explore product <ArrowUpRight size={13} />
                </span>
              </Link>
              <div className="rg8-product-body">
                <span className="rg8-product-category">
                  {product.brand || product.category || "PRODUCT"}
                </span>

                {product.sku?.startsWith("RG-DEMO-") && (
                  <span className="rg8-sample-badge">Sample product</span>
                )}

                <h3>{product.name}</h3>
                <p>
                  {product.description ||
                    "Explore customer reviews and product insights."}
                </p>
                <Link
                  className="rg8-product-link"
                  to={`/customer/products/${product.id}`}
                >
                  View product insights <ArrowUpRight size={15} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && items.length > 0 && (
        <div className="rg8-pagination">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={
              items.length < 24 || (total != null && page * 24 >= total)
            }
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </main>
  );
}
