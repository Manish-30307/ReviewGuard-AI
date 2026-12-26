import { Component } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import "../pages/Phase10.css";

export default class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // Keep a useful diagnostic in the browser console during development.
    // Do not send user data or stack traces to a remote service here.
    if (import.meta.env?.DEV) {
      console.error("ReviewGuard UI error:", error, errorInfo);
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="rg-crash-page">
        <section className="rg-crash-card" role="alert">
          <div className="rg-crash-icon"><AlertTriangle size={25} /></div>
          <p className="rg-crash-eyebrow">UNEXPECTED APPLICATION ERROR</p>
          <h1>Something went wrong.</h1>
          <p className="rg-crash-description">
            ReviewGuard AI couldn't display this screen. Reload the application to try again.
            Your account data has not been intentionally changed by this error screen.
          </p>
          <button type="button" className="rg-crash-button" onClick={this.handleReload}>
            <RefreshCw size={16} /> Reload application
          </button>
          {import.meta.env?.DEV && this.state.error?.message ? (
            <details className="rg-crash-details">
              <summary>Developer error details</summary>
              <pre>{this.state.error.message}</pre>
            </details>
          ) : null}
        </section>
      </main>
    );
  }
}
