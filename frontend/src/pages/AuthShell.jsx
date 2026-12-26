import { Link } from "react-router-dom";
import { Activity, BarChart3, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import "./AuthPages.css";

export default function AuthShell({ eyebrow, title, subtitle, children }) {
  return (
    <main className="rg-auth-page">
      <section className="rg-auth-story" aria-label="ReviewGuard AI">
        <Link to="/login" className="rg-auth-brand">
          <span className="rg-auth-brand-mark"><ShieldCheck size={23} /></span>
          <span className="rg-auth-brand-copy">
            <strong>ReviewGuard</strong>
            <small>AI REVIEW INTELLIGENCE</small>
          </span>
        </Link>

        <div className="rg-auth-story-content">
          <span className="rg-auth-eyebrow"><Sparkles size={14} /> {eyebrow}</span>
          <h1>{title}</h1>
          <p className="rg-auth-story-subtitle">{subtitle}</p>

          <div className="rg-auth-benefits">
            <div className="rg-auth-benefit">
              <span><Activity size={18} /></span>
              <p><strong>Understand sentiment</strong><small>See what customers really think.</small></p>
            </div>
            <div className="rg-auth-benefit">
              <span><BarChart3 size={18} /></span>
              <p><strong>Discover product trends</strong><small>Turn feedback into better decisions.</small></p>
            </div>
            <div className="rg-auth-benefit">
              <span><ShieldAlert size={18} /></span>
              <p><strong>Protect review trust</strong><small>Identify suspicious review patterns.</small></p>
            </div>
          </div>
        </div>

        <p className="rg-auth-story-footer">Clear signals. Better decisions.</p>
      </section>

      <section className="rg-auth-panel">
        <div className="rg-auth-panel-inner">
          <Link to="/login" className="rg-auth-mobile-brand">
            <span className="rg-auth-brand-mark"><ShieldCheck size={21} /></span>
            <strong>ReviewGuard AI</strong>
          </Link>
          {children}
        </div>
      </section>
    </main>
  );
}

export function AuthField({ label, htmlFor, hint, children }) {
  return (
    <div className="rg-auth-field">
      <label className="rg-auth-field-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint ? <small className="rg-auth-field-hint">{hint}</small> : null}
    </div>
  );
}

export function AuthError({ children }) {
  return <div className="rg-auth-error" role="alert">{children}</div>;
}
