import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight, Building2, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AuthShell, { AuthError, AuthField } from "./AuthShell";

const initialValues = {
  full_name: "",
  email: "",
  password: "",
  role: "customer",
  organization_name: "",
};

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(initialValues);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState({});

  const passwordRules = useMemo(() => ({
    length: form.password.length >= 10 && form.password.length <= 128,
    letter: /\p{L}/u.test(form.password),
    number: /\d/.test(form.password),
  }), [form.password]);

  const nameValid = form.full_name.trim().length >= 2 && form.full_name.trim().length <= 150;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) && form.email.trim().length <= 255;
  const passwordValid = Object.values(passwordRules).every(Boolean);
  const organizationValid =
    form.role !== "business" ||
    (form.organization_name.trim().length >= 2 && form.organization_name.trim().length <= 200);

  const formValid = nameValid && emailValid && passwordValid && organizationValid;

  if (user) {
    return <Navigate to={user.role === "business" ? "/" : "/customer"} replace />;
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({
      full_name: true,
      email: true,
      password: true,
      organization_name: true,
    });

    if (!formValid) {
      setError("Please correct the highlighted fields before continuing.");
      return;
    }

    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      role: form.role,
    };

    if (form.role === "business") {
      payload.organization_name = form.organization_name.trim();
    }

    try {
      setSubmitting(true);
      setError("");
      const createdUser = await register(payload);
      navigate(createdUser.role === "business" ? "/" : "/customer", { replace: true });
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="GET STARTED"
      title={<>Make every<br />review count.</>}
      subtitle="Create your account and get a clearer view of the feedback that shapes your product."
    >
      <div className="rg-auth-heading rg-auth-register-heading">
        <h2>Create your account</h2>
        <p>Start with a few details. You can update your profile later.</p>
      </div>

      <form className="rg-auth-form rg-auth-register-form" onSubmit={handleSubmit}>
        <AuthField label="Full name" htmlFor="register-name">
          <div className={`rg-auth-input-wrap ${touched.full_name && !nameValid ? "is-invalid" : ""}`}>
            <UserRound size={17} aria-hidden="true" />
            <input
              id="register-name"
              name="full_name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={150}
              value={form.full_name}
              onBlur={() => setTouched((current) => ({ ...current, full_name: true }))}
              onChange={(event) => updateField("full_name", event.target.value)}
              placeholder="Your full name"
            />
          </div>
          {touched.full_name && !nameValid ? <small className="rg-auth-inline-error">Enter a name between 2 and 150 characters.</small> : null}
        </AuthField>

        <AuthField label="Email address" htmlFor="register-email">
          <div className={`rg-auth-input-wrap ${touched.email && !emailValid ? "is-invalid" : ""}`}>
            <Mail size={17} aria-hidden="true" />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={form.email}
              onBlur={() => setTouched((current) => ({ ...current, email: true }))}
              onChange={(event) => updateField("email", event.target.value)}
              placeholder="name@company.com"
            />
          </div>
          {touched.email && !emailValid ? <small className="rg-auth-inline-error">Enter a valid email address.</small> : null}
        </AuthField>

        <AuthField
          label="Password"
          htmlFor="register-password"
          hint="At least 10 characters, including one letter and one number."
        >
          <div className={`rg-auth-input-wrap ${touched.password && !passwordValid ? "is-invalid" : ""}`}>
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={128}
              value={form.password}
              onBlur={() => setTouched((current) => ({ ...current, password: true }))}
              onChange={(event) => updateField("password", event.target.value)}
              placeholder="Create a password"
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
          <div className="rg-auth-password-rules" aria-live="polite">
            <span className={passwordRules.length ? "passed" : ""}><Check size={12} /> 10–128 characters</span>
            <span className={passwordRules.letter ? "passed" : ""}><Check size={12} /> A letter</span>
            <span className={passwordRules.number ? "passed" : ""}><Check size={12} /> A number</span>
          </div>
        </AuthField>

        <div className="rg-auth-field">
          <span className="rg-auth-field-label">I am joining as</span>
          <div className="rg-auth-role-options">
            <button
              type="button"
              className={`rg-auth-role-card ${form.role === "customer" ? "selected" : ""}`}
              onClick={() => updateField("role", "customer")}
              aria-pressed={form.role === "customer"}
            >
              <span className="rg-auth-role-icon"><UserRound size={18} /></span>
              <span className="rg-auth-role-copy"><strong>Customer</strong><small>Explore products and write reviews</small></span>
              <span className="rg-auth-role-radio" />
            </button>
            <button
              type="button"
              className={`rg-auth-role-card ${form.role === "business" ? "selected" : ""}`}
              onClick={() => updateField("role", "business")}
              aria-pressed={form.role === "business"}
            >
              <span className="rg-auth-role-icon"><Building2 size={18} /></span>
              <span className="rg-auth-role-copy"><strong>Business</strong><small>Manage products and review insights</small></span>
              <span className="rg-auth-role-radio" />
            </button>
          </div>
        </div>

        {form.role === "business" ? (
          <AuthField label="Organization name" htmlFor="register-organization">
            <div className={`rg-auth-input-wrap ${touched.organization_name && !organizationValid ? "is-invalid" : ""}`}>
              <Building2 size={17} aria-hidden="true" />
              <input
                id="register-organization"
                name="organization_name"
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={form.organization_name}
                onBlur={() => setTouched((current) => ({ ...current, organization_name: true }))}
                onChange={(event) => updateField("organization_name", event.target.value)}
                placeholder="Your business or organization"
              />
            </div>
            {touched.organization_name && !organizationValid ? <small className="rg-auth-inline-error">Enter an organization name between 2 and 200 characters.</small> : null}
          </AuthField>
        ) : null}

        {error ? <AuthError>{error}</AuthError> : null}

        <button className="rg-auth-submit" type="submit" disabled={submitting}>
          {submitting ? <span className="rg-auth-spinner" /> : <>Create account <ArrowRight size={17} /></>}
        </button>
      </form>

      <p className="rg-auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      <p className="rg-auth-legal">Your account details are handled securely.</p>
    </AuthShell>
  );
}
