import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Plus, Search, Pencil, Trash2, X, Package, RefreshCw, ChevronLeft,
  ChevronRight, Image as ImageIcon, Boxes, CheckCircle2, Archive,
  ExternalLink, Tag, AlertCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import api from "../services/api";
import ProductCSVImport from "../components/ProductCSVImport";

const emptyForm = {
  name: "", description: "", category: "", brand: "", sku: "", image_url: "", status: "active",
};
const PAGE_SIZE = 12;

function getErrorMessage(error, fallback) {
  return error?.response?.data?.detail || fallback;
}

function ProductModal({ open, product, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editing = Boolean(product);

  useEffect(() => {
    if (!open) return;
    setForm(product ? {
      name: product.name || "", description: product.description || "",
      category: product.category || "", brand: product.brand || "",
      sku: product.sku || "", image_url: product.image_url || "",
      status: product.status || "active",
    } : emptyForm);
    setError("");
  }, [open, product]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSaved({
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        brand: form.brand.trim() || null,
        sku: form.sku.trim() || null,
        image_url: form.image_url.trim() || null,
        ...(editing ? { status: form.status } : {}),
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save this product. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="rg-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
          <motion.section className="rg-modal rg-product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} transition={{ duration: 0.2 }}>
            <div className="rg-modal-head">
              <div className="rg-modal-title-wrap">
                <span className="rg-modal-icon"><Package size={19} /></span>
                <div>
                  <h2 id="product-modal-title">{editing ? "Edit product" : "Add a product"}</h2>
                  <p>{editing ? "Update the product information in your catalog." : "Add a product to start collecting and analyzing customer feedback."}</p>
                </div>
              </div>
              <button className="rg-icon-button" type="button" onClick={onClose} disabled={saving} aria-label="Close dialog"><X size={19} /></button>
            </div>

            <form onSubmit={handleSubmit} className="rg-modal-form">
              {error && <div className="rg-alert rg-alert-error"><AlertCircle size={17} />{error}</div>}
              <div className="rg-form-grid">
                <label className="rg-field rg-field-full">
                  <span>Product name <b>*</b></span>
                  <input className="rg-input" required minLength={2} maxLength={200} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Wireless Headphones" autoFocus />
                </label>
                <label className="rg-field">
                  <span>Brand</span>
                  <input className="rg-input" maxLength={100} value={form.brand} onChange={(e) => update("brand", e.target.value)} placeholder="Brand name" />
                </label>
                <label className="rg-field">
                  <span>Category</span>
                  <input className="rg-input" maxLength={100} value={form.category} onChange={(e) => update("category", e.target.value)} placeholder="e.g. Electronics" />
                </label>
                <label className="rg-field">
                  <span>SKU</span>
                  <input className="rg-input" maxLength={100} value={form.sku} onChange={(e) => update("sku", e.target.value)} placeholder="Product SKU" />
                </label>
                {editing && <label className="rg-field">
                  <span>Status</span>
                  <select className="rg-input" value={form.status} onChange={(e) => update("status", e.target.value)}>
                    <option value="active">Active</option><option value="inactive">Inactive</option>
                  </select>
                </label>}
                <label className="rg-field rg-field-full">
                  <span>Product image URL</span>
                  <input className="rg-input" type="url" maxLength={2048} value={form.image_url} onChange={(e) => update("image_url", e.target.value)} placeholder="https://example.com/product.jpg" />
                </label>
                <label className="rg-field rg-field-full">
                  <span>Description</span>
                  <textarea className="rg-input rg-textarea" rows={4} value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="Add a short description of this product..." />
                </label>
              </div>
              {form.image_url.trim() && (
                <div className="rg-image-preview"><img src={form.image_url} alt="Product preview" onError={(e) => { e.currentTarget.style.display = "none"; }} /><span>Image preview</span></div>
              )}
              <div className="rg-modal-actions">
                <button className="rg-button rg-button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
                <button className="rg-button rg-button-primary" type="submit" disabled={saving}>{saving ? <><span className="rg-spinner" />Saving...</> : editing ? "Save changes" : <><Plus size={17} />Create product</>}</button>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Products() {
  const { selectedOrganization } = useOutletContext();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [busyProductId, setBusyProductId] = useState(null);

  const loadProducts = useCallback(async () => {
    if (!selectedOrganization?.id) {
      setProducts([]); setTotal(0); setLoading(false); return;
    }
    setLoading(true); setError("");
    try {
      const response = await api.get("/products", { params: {
        organization_id: selectedOrganization.id,
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        page, page_size: PAGE_SIZE,
      } });
      setProducts(response.data.items || []);
      setTotal(response.data.total || 0);
      setTotalPages(Math.max(1, response.data.total_pages || 1));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load products."));
    } finally { setLoading(false); }
  }, [selectedOrganization?.id, search, statusFilter, page]);

  useEffect(() => { setPage(1); }, [selectedOrganization?.id, search, statusFilter]);
  useEffect(() => { loadProducts(); }, [loadProducts]);

  const pageStats = useMemo(() => ({
    active: products.filter((item) => item.status === "active").length,
    inactive: products.filter((item) => item.status === "inactive").length,
  }), [products]);

  function openCreate() { setEditingProduct(null); setModalOpen(true); }
  function openEdit(product) { setEditingProduct(product); setModalOpen(true); }

  async function saveProduct(payload) {
    if (!selectedOrganization?.id) return;
    if (editingProduct) {
      await api.patch(`/products/${editingProduct.id}`, payload, { params: { organization_id: selectedOrganization.id } });
    } else {
      await api.post("/products", { ...payload, organization_id: selectedOrganization.id });
    }
    await loadProducts();
  }

  async function deactivateProduct(product) {
    const confirmed = window.confirm(`Deactivate “${product.name}”? It will no longer be available to customers.`);
    if (!confirmed) return;
    setBusyProductId(product.id); setError("");
    try {
      await api.delete(`/products/${product.id}`, { params: { organization_id: selectedOrganization.id } });
      await loadProducts();
    } catch (err) { setError(getErrorMessage(err, "Unable to deactivate product.")); }
    finally { setBusyProductId(null); }
  }

  if (!selectedOrganization) return <div className="rg-empty-org"><span className="rg-empty-icon"><Boxes size={25} /></span><h2>Select an organization</h2><p>Create or select an organization to manage its product catalog.</p></div>;

  return (
    <motion.div className="rg-page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="rg-page-header">
        <div><div className="rg-eyebrow">CATALOG MANAGEMENT</div><h1>Products</h1><p>Manage your catalog and keep product information organized.</p></div>
        <button className="rg-button rg-button-primary" onClick={openCreate}><Plus size={18} />Add product</button>
      </div>
      
      <ProductCSVImport
        organizationId={selectedOrganization.id}
        onImported={loadProducts}
      />

      <div className="rg-stat-grid rg-product-stats">
        <div className="rg-stat-card"><span className="rg-stat-icon rg-stat-indigo"><Package size={19} /></span><div><span className="rg-stat-label">Products found</span><strong>{total.toLocaleString()}</strong><small>Matching your current filters</small></div></div>
        <div className="rg-stat-card"><span className="rg-stat-icon rg-stat-green"><CheckCircle2 size={19} /></span><div><span className="rg-stat-label">Active on this page</span><strong>{pageStats.active}</strong><small>Visible active products</small></div></div>
        <div className="rg-stat-card"><span className="rg-stat-icon rg-stat-amber"><Archive size={19} /></span><div><span className="rg-stat-label">Inactive on this page</span><strong>{pageStats.inactive}</strong><small>Visible inactive products</small></div></div>
      </div>

      <section className="rg-panel">
        <div className="rg-toolbar">
          <div className="rg-search-wrap"><Search size={18} /><input aria-label="Search products" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products, brands or categories..." /><kbd>⌘ K</kbd></div>
          <div className="rg-toolbar-right">
            <div className="rg-segmented" aria-label="Filter product status">
              {[ ["all", "All products"], ["active", "Active"], ["inactive", "Inactive"] ].map(([value, label]) => <button key={value} className={statusFilter === value ? "is-active" : ""} onClick={() => setStatusFilter(value)}>{label}</button>)}
            </div>
            <button className="rg-icon-button rg-refresh-button" onClick={loadProducts} disabled={loading} title="Refresh products" aria-label="Refresh products"><RefreshCw size={17} className={loading ? "rg-spin" : ""} /></button>
          </div>
        </div>

        {error && <div className="rg-alert rg-alert-error"><AlertCircle size={17} />{error}</div>}
        <div className="rg-table-heading"><div><h2>Product catalog</h2><p>{total.toLocaleString()} {total === 1 ? "product" : "products"} {search ? "matching your search" : "in this view"}</p></div><span className="rg-page-count">Page {page} of {totalPages}</span></div>

        <div className="rg-table-scroll"><table className="rg-table rg-products-table"><thead><tr><th>Product</th><th>Brand</th><th>Category</th><th>Status</th><th className="rg-align-right">Actions</th></tr></thead>
          <tbody>
            {loading ? Array.from({ length: 5 }).map((_, index) => <tr key={index}><td colSpan={5}><div className="rg-skeleton-row"><span /><span /><span /></div></td></tr>) : products.length === 0 ? <tr><td colSpan={5}><div className="rg-empty-state"><span className="rg-empty-icon"><Package size={26} /></span><h3>{search || statusFilter !== "all" ? "No matching products" : "Your catalog is empty"}</h3><p>{search || statusFilter !== "all" ? "Try adjusting your search or status filter." : "Add your first product to start building your catalog."}</p>{!search && statusFilter === "all" && <button className="rg-button rg-button-primary rg-button-small" onClick={openCreate}><Plus size={16} />Add product</button>}</div></td></tr> : products.map((product) => <motion.tr key={product.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <td><div className="rg-product-cell">{product.image_url ? <img className="rg-product-thumb" src={product.image_url} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : <span className="rg-product-thumb rg-product-thumb-placeholder"><ImageIcon size={18} /></span>}<div className="rg-product-name-wrap"><strong>{product.name}</strong><small>SKU · {product.sku || "Not provided"}</small></div></div></td>
              <td><span className="rg-table-muted">{product.brand || "—"}</span></td>
              <td>{product.category ? <span className="rg-category-pill"><Tag size={12} />{product.category}</span> : <span className="rg-table-muted">—</span>}</td>
              <td><span className={`rg-status-pill ${product.status === "active" ? "is-active" : "is-inactive"}`}><i />{product.status}</span></td>
              <td><div className="rg-row-actions"><button className="rg-icon-button" onClick={() => openEdit(product)} title="Edit product" aria-label={`Edit ${product.name}`}><Pencil size={16} /></button>{product.status === "active" && <button className="rg-icon-button rg-danger-icon" onClick={() => deactivateProduct(product)} disabled={busyProductId === product.id} title="Deactivate product" aria-label={`Deactivate ${product.name}`}>{busyProductId === product.id ? <span className="rg-spinner" /> : <Trash2 size={16} />}</button>}{product.image_url && <a className="rg-icon-button" href={product.image_url} target="_blank" rel="noreferrer" title="Open product image" aria-label="Open product image"><ExternalLink size={15} /></a>}</div></td>
            </motion.tr>)}
          </tbody>
        </table></div>
        <div className="rg-pagination"><span>Showing {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span><div><button className="rg-page-button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={16} />Previous</button><button className="rg-page-button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next<ChevronRight size={16} /></button></div></div>
      </section>
      <ProductModal open={modalOpen} product={editingProduct} onClose={() => setModalOpen(false)} onSaved={saveProduct} />
    </motion.div>
  );
}
