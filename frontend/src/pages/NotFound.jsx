import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Compass, Home, ShieldCheck } from "lucide-react";
import "./AuthPages.css";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <main className="rg-notfound-page">
      <header className="rg-notfound-header">
        <Link to="/login" className="rg-notfound-brand">
          <span><ShieldCheck size={21} /></span>
          ReviewGuard AI
        </Link>
        <span className="rg-notfound-label">PAGE NOT FOUND</span>
      </header>

      <section className="rg-notfound-content">
        <div className="rg-notfound-visual" aria-hidden="true">
          <div className="rg-notfound-orbit rg-orbit-one" />
          <div className="rg-notfound-orbit rg-orbit-two" />
          <div className="rg-notfound-icon"><Compass size={42} strokeWidth={1.5} /></div>
          <span className="rg-notfound-number">404</span>
        </div>

        <p className="rg-notfound-kicker">LOOKS LIKE A WRONG TURN</p>
        <h1>This page doesn’t exist.</h1>
        <p className="rg-notfound-description">
          The link may be outdated, or the page may have moved. Let’s get you back to the right place.
        </p>

        <div className="rg-notfound-actions">
          <button type="button" className="rg-auth-submit" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Go back
          </button>
          <Link to="/" className="rg-notfound-home">
            <Home size={16} /> Go to home <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <footer className="rg-notfound-footer">ReviewGuard AI · Product Review Intelligence</footer>
    </main>
  );
}
