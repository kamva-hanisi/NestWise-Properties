import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { verifyAdminInvitation } from "../services/api.js";

const readCode = (hash) => new URLSearchParams(hash.slice(1)).get("code")?.trim() || "";

export default function InviteSignupPage() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, register } = useAuth();
  const [linkCode, setLinkCode] = useState(() => readCode(hash));
  const [code, setCode] = useState(() => readCode(hash));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [linkError, setLinkError] = useState(null);

  useEffect(() => {
    if (!hash) return;
    const nextCode = readCode(hash);
    setLinkCode(nextCode);
    setCode(nextCode);
    navigate(pathname, { replace: true });
  }, [hash, navigate, pathname]);

  useEffect(() => {
    if (!linkCode || code !== linkCode) return;
    const controller = new AbortController();
    verifyAdminInvitation(code, controller.signal)
      .then(({ email: invitedEmail }) => {
        if (controller.signal.aborted) return;
        setEmail((current) => current || invitedEmail);
        setLinkError(null);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setLinkError({ code, message: failure.message });
      });
    return () => controller.abort();
  }, [code, linkCode]);

  if (isAuthenticated && user.role === "admin") return <Navigate to="/admin" replace />;

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await register({ name, email, password, code: code.trim() }, { area: "admin" });
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <section className="section container client-auth-page">
      <div className="client-auth-image" aria-hidden="true" />
      <div className="auth-card client-auth-card">
        <h1>Admin sign up</h1>
        <p>Use the email address and setup code from your invitation to create your admin account.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>
            <span>Full name</span>
            <input name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)}
              maxLength={120} required />
          </label>
          <label>
            <span>Email address</span>
            <input name="email" type="email" autoComplete="username" value={email}
              onChange={(event) => setEmail(event.target.value)} maxLength={190} required />
          </label>
          <label>
            <span>Setup code</span>
            <input name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} value={code}
              onChange={(event) => setCode(event.target.value)} required />
          </label>
          <PasswordField label="Choose a password" name="password" value={password}
            autoComplete="new-password" onChange={(event) => setPassword(event.target.value)}
            minLength={12} maxLength={128} hint="Use at least 12 characters." required />
          {(error || (linkError?.code === code && linkError.message)) && (
            <p className="alert alert-error" role="alert">{error || linkError.message}</p>
          )}
          <button className="button button-secondary" type="submit" disabled={submitting}>
            {submitting ? "Creating account…" : "Create admin account"}
          </button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/admin/signin">Sign in</Link></p>
      </div>
    </section>
  );
}
