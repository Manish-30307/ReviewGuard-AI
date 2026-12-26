import { useRef, useState } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";
import api from "../services/api";
import "./ProductCSVImport.css";

const CSV_TEMPLATE = [
  "name,description,category,brand,sku,image_url",
  '"Wireless Headphones","Bluetooth headphones with noise cancellation","Electronics","SoundMax","SM-100","https://example.com/headphones.jpg"',
  '"Running Shoes","Lightweight running shoes","Footwear","SportPro","SP-200",""',
].join("\n");

function downloadTemplate() {
  const blob = new Blob(
    [CSV_TEMPLATE],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "reviewguard-products-template.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

function getErrorMessage(error) {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  return "Unable to import products. Please try again.";
}

export default function ProductCSVImport({
  organizationId,
  onImported,
}) {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];

    setError("");
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Please select a CSV file.");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setFile(null);
      setError("File size cannot exceed 10 MB.");
      event.target.value = "";
      return;
    }

    setFile(selectedFile);
  }

  async function handleUpload(event) {
    event.preventDefault();

    if (!file || !organizationId) {
      setError("Please select a CSV file.");
      return;
    }

    setUploading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("organization_id", String(organizationId));
      formData.append("file", file);

      const response = await api.post(
        "/imports/products/csv",
        formData
      );

      setResult(response.data);
      setFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      if (response.data.successful_rows > 0) {
        await onImported?.();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rg-product-import">
      <div className="rg-product-import-header">
        <div className="rg-product-import-title">
          <span className="rg-product-import-icon">
            <FileSpreadsheet size={20} />
          </span>

          <div>
            <h2>Import products using CSV</h2>
            <p>
              Upload multiple products to your organization catalog.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="rg-button rg-button-secondary"
          onClick={downloadTemplate}
        >
          <Download size={16} />
          Download template
        </button>
      </div>

      <form onSubmit={handleUpload}>
        <div className="rg-product-import-controls">
          <label className="rg-product-file-input">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={uploading}
            />

            <Upload size={19} />

            <span>
              {file ? file.name : "Choose a CSV file"}
            </span>
          </label>

          <button
            type="submit"
            className="rg-button rg-button-primary"
            disabled={!file || uploading}
          >
            {uploading ? (
              <>
                <span className="rg-spinner" />
                Importing...
              </>
            ) : (
              <>
                <Upload size={17} />
                Import products
              </>
            )}
          </button>
        </div>

        <p className="rg-product-import-hint">
          CSV only · Maximum file size 10 MB · Maximum 10,000 rows
        </p>
      </form>

      {error && (
        <div className="rg-alert rg-alert-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {result && (
        <div className="rg-product-import-result">
          <div className="rg-product-import-result-heading">
            <CheckCircle2 size={19} />
            <div>
              <strong>Import completed</strong>
              <span>{result.filename}</span>
            </div>
          </div>

          <div className="rg-product-import-summary">
            <div>
              <span>Total rows</span>
              <strong>{result.total_rows}</strong>
            </div>

            <div className="is-success">
              <span>Imported</span>
              <strong>{result.successful_rows}</strong>
            </div>

            <div className="is-error">
              <span>Failed</span>
              <strong>{result.failed_rows}</strong>
            </div>
          </div>

          {result.errors?.length > 0 && (
            <div className="rg-product-import-errors">
              <h3>
                <XCircle size={17} />
                Rows that could not be imported
              </h3>

              <div className="rg-product-import-error-list">
                {result.errors.map((item, index) => (
                  <div key={`${item.row}-${index}`}>
                    <strong>Row {item.row}</strong>
                    <span>{item.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}