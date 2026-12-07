import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { verifyAccessLink } from "../services/api.js";

const readCode = (hash) => new URLSearchParams(hash.slice(1)).get("code")?.trim() || "";

const pages = {
  owner: {
    title: "Set up your owner account",
    start: "Open the private setup link to set up your website owner account.",
    loading: "Checking your setup link…",
    action: "Create owner account"
  },
  admin: {
    title: "Set up your admin account",
    start: "Open the invitation link from the website owner to create your admin account.",
    loading: "Checking your invitation…",
    action: "Create admin account"
  }
};

export default function InviteSignupPage({ area }) {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, register } = useAuth();
  const [code, setCode] = useState(() => readCode(hash));
  const [link, setLink] = useState(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const page = pages[area];

  useEffect(() => {
    if (!hash) return;
    setCode(readCode(hash));
    navigate(pathname, { replace: true });
  }, [hash, navigate, pathname]);

  useEffect(() => {
    if (!code) return;
    const controller = new AbortController();
    verifyAccessLink(area, code, controller.signal)
      .then(({ email }) => { if (!controller.signal.aborted) setLink({ code, email }); })
      .catch((failure) => { if (!controller.signal.aborted) setLink({ code, error: failure.message }); });
    return () => controller.abort();
  }, [area, code]);

  if (isAuthenticated && user.role === area) return <Navigate to={`/${area}`} replace />;

  const currentLink = link?.code === code ? link : null;
  const linkError = currentLink?.error;

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await register({ name, email: currentLink.email, password, code }, { area });
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <section className="section container client-auth-page">
      <div className="client-auth-image" aria-hidden="true" />
      <div className="auth-card client-auth-card">
        <h1>{page.title}</h1>
        {!code ? (
          <p>{page.start}</p>
        ) : linkError ? (
          <p className="alert alert-error" role="alert">{linkError}</p>
        ) : !currentLink ? (
          <p role="status">{page.loading}</p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <label>
              <span>Full name</span>
              <input name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)}
                maxLength={120} required />
            </label>
            <label>
              <span>Email address</span>
              <input name="email" type="email" autoComplete="username" value={currentLink.email} readOnly />
            </label>
            <PasswordField label="Choose a password" name="password" value={password}
              autoComplete="new-password" onChange={(event) => setPassword(event.target.value)}
              minLength={12} maxLength={128} hint="Use at least 12 characters." required />
            {error && <p className="alert alert-error" role="alert">{error}</p>}
            <button className="button button-secondary" type="submit" disabled={submitting}>
              {submitting ? "Creating account…" : page.action}
            </button>
          </form>
        )}
        <p className="auth-switch">Already set up? <Link to={`/${area}/signin`}>Sign in</Link></p>
      </div>
    </section>
  );
}
