import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AuthShell, { AuthError, AuthField } from "./AuthShell";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === "business" ? "/" : "/customer"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }

    try {
      setSubmitting(true);
      const loggedInUser = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      const fallbackPath = loggedInUser.role === "business" ? "/" : "/customer";
      const requestedPath = location.state?.from?.pathname;
      const requestedRole = requestedPath?.startsWith("/customer") ? "customer" : "business";
      const canReturnToRequestedPath =
        requestedPath &&
        requestedPath.startsWith("/") &&
        !requestedPath.startsWith("//") &&
        !["/login", "/register"].includes(requestedPath) &&
        requestedRole === loggedInUser.role;

      navigate(canReturnToRequestedPath ? requestedPath : fallbackPath, { replace: true });
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to sign in. Check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title={<>Good to see<br />you again.</>}
      subtitle="Sign in to continue turning customer feedback into confident decisions."
    >
      <div className="rg-auth-heading">
        <h2>Sign in</h2>
        <p>Enter your account details to continue.</p>
      </div>

      <form className="rg-auth-form" onSubmit={handleSubmit}>
        <AuthField label="Email address" htmlFor="login-email">
          <div className="rg-auth-input-wrap">
            <Mail size={17} aria-hidden="true" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
            />
          </div>
        </AuthField>

        <AuthField label="Password" htmlFor="login-password">
          <div className="rg-auth-input-wrap">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />
            <button
              className="rg-auth-password-toggle"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </AuthField>

        {error ? <AuthError>{error}</AuthError> : null}

        <button className="rg-auth-submit" type="submit" disabled={submitting}>
          {submitting ? <span className="rg-auth-spinner" /> : <>Sign in <ArrowRight size={17} /></>}
        </button>
      </form>

      <p className="rg-auth-switch">
        Don't have an account? <Link to="/register">Create an account</Link>
      </p>
      <p className="rg-auth-legal">ReviewGuard AI · Product Review Intelligence</p>
    </AuthShell>
  );
}
