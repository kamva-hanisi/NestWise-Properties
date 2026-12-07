import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const initialForm = { name: "", email: "", phone: "", password: "" };

function AuthPage({ mode }) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isAuthenticated, user, login, register } = useAuth();
  const { state } = useLocation();
  const next = typeof state?.next === "string" && /^\/(account|owners|properties\/\d+|post\/(sell|rent))$/.test(state.next)
    ? state.next
    : user?.role === "admin" ? "/admin" : "/account";
  const isSignup = mode === "signup";

  if (isAuthenticated) return <Navigate to={next} replace />;

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isSignup) await register(form);
      else await login({ email: form.email, password: form.password });
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <section className="section container client-auth-page">
      <div className="client-auth-image" aria-hidden="true" />
      <div className="auth-card client-auth-card">
        <h1>{isSignup ? "Create your account" : "Sign in to NestWise"}</h1>
        <p>{isSignup
          ? "Book viewings and submit properties to sell or rent out."
          : "Pick up where you left off with your viewings and property submissions."}</p>
        <form className="auth-form" onSubmit={submit}>
          {isSignup && (
            <label>
              <span>Full name</span>
              <input name="name" autoComplete="name" value={form.name} onChange={change} maxLength={120} required />
            </label>
          )}
          <label>
            <span>Email address</span>
            <input name="email" type="email" autoComplete="username" value={form.email} onChange={change} maxLength={190} required />
          </label>
          {isSignup && (
            <label>
              <span>Phone number (optional)</span>
              <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={change} maxLength={40} />
            </label>
          )}
          <label>
            <span>Password</span>
            <input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"}
              value={form.password} onChange={change} minLength={isSignup ? 6 : undefined}
              aria-describedby={isSignup ? "signup-password-hint" : undefined} required />
            {isSignup && <small id="signup-password-hint">Use at least 6 characters.</small>}
          </label>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>
            {submitting ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {isSignup ? "Already have an account?" : "Need an account?"}{" "}
          <Link to={isSignup ? "/signin" : "/signup"} state={state}>{isSignup ? "Sign in" : "Sign up"}</Link>
        </p>
      </div>
    </section>
  );
}

export default AuthPage;
