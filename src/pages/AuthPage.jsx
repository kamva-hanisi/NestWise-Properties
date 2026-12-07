import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const initialForm = { name: "", email: "", phone: "", password: "", code: "" };
const pages = {
  client: {
    signIn: "/signin", signUp: "/signup", home: "/account",
    title: "Sign in to NestWise",
    intro: "Sign in to request viewings and follow your property requests.",
    signupTitle: "Create your account",
    signupIntro: "Create an account to browse, request viewings, and follow your property requests."
  },
  owner: {
    signIn: "/owner/signin", signUp: "/owner/signup", home: "/owner",
    title: "Website owner sign in",
    intro: "Manage admin accounts and the public site's business details.",
    signupTitle: "Create the website owner account",
    signupIntro: "Use the email and one-time setup code configured for this website.",
    codeLabel: "Setup code"
  },
  admin: {
    signIn: "/admin/signin", signUp: "/admin/signup", home: "/admin",
    title: "Admin sign in",
    intro: "Use your staff account to manage listings, property submissions, enquiries, and viewings.",
    signupTitle: "Create your admin account",
    signupIntro: "Use the email and invitation code provided by the website owner.",
    codeLabel: "Invitation code"
  }
};

const returnPaths = {
  client: /^\/(account|submissions|properties\/\d+|post\/(sell|rent))$/,
  admin: /^\/admin(?:\/(?:listings(?:\?owner=\d+)?|settings))?$/,
  owner: /^\/owner$/
};

function AuthPage({ mode, area = "client" }) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isAuthenticated, user, login, register } = useAuth();
  const { state } = useLocation();
  const page = pages[area];
  const isClientPage = area === "client";
  const isSignup = mode === "signup";
  const needsCode = isSignup && !isClientPage;
  const minimumPasswordLength = isClientPage ? 6 : 12;
  const next = typeof state?.next === "string" && returnPaths[area].test(state.next) ? state.next : page.home;

  if (isAuthenticated && user.role === area) {
    return <Navigate to={next} replace />;
  }

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isSignup) await register({ ...form, code: form.code.trim() }, { area });
      else await login({ email: form.email, password: form.password }, { area });
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <section className="section container client-auth-page">
      <div className="client-auth-image" aria-hidden="true" />
      <div className="auth-card client-auth-card">
        <h1>{isSignup ? page.signupTitle : page.title}</h1>
        <p>{isSignup ? page.signupIntro : page.intro}</p>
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
          {isSignup && isClientPage && (
            <label>
              <span>Phone number (optional)</span>
              <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={change} maxLength={40} />
            </label>
          )}
          {needsCode && (
            <label>
              <span>{page.codeLabel}</span>
              <input name="code" type="password" autoComplete="off" value={form.code} onChange={change}
                maxLength={64} minLength={64} required />
            </label>
          )}
          <label>
            <span>Password</span>
            <input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"}
              value={form.password} onChange={change} minLength={isSignup ? minimumPasswordLength : undefined}
              maxLength={needsCode ? 128 : undefined}
              aria-describedby={isSignup ? "signup-password-hint" : undefined} required />
            {isSignup && <small id="signup-password-hint">Use at least {minimumPasswordLength} characters.</small>}
          </label>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>
            {submitting ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {isSignup ? "Already have an account?" : "Need an account?"}{" "}
          <Link to={isSignup ? page.signIn : page.signUp} state={state}>{isSignup ? "Sign in" : "Sign up"}</Link>
        </p>
      </div>
    </section>
  );
}

export default AuthPage;
