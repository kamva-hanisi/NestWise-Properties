import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { confirmPasswordReset, requestPasswordReset } from "../services/api.js";

const signin = { client: "/signin", admin: "/admin/signin", owner: "/owner/signin" };
const readCode = (hash) => new URLSearchParams(hash.slice(1)).get("code") || "";

export default function PasswordRecovery({ reset = false }) {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const requestedArea = new URLSearchParams(search).get("area");
  const area = Object.hasOwn(signin, requestedArea) ? requestedArea : "client";
  const [code, setCode] = useState(() => readCode(hash));
  const [email, setEmail] = useState(typeof state?.email === "string" ? state.email : "");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const minimum = area === "client" ? 6 : 12;
  const resetRequest = `/forgot-password?area=${area}`;

  useEffect(() => {
    if (!reset || !hash) return;
    setCode(readCode(hash));
    navigate(pathname + search, { replace: true });
  }, [reset, hash, pathname, search, navigate]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (reset) {
        await confirmPasswordReset({ code, password });
        logout();
        navigate(signin[area], { replace: true, state: { passwordReset: true } });
      } else {
        const result = await requestPasswordReset({ area, email });
        setNotice(result.message);
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section container client-auth-page">
      <div className="client-auth-image" aria-hidden="true" />
      <div className="auth-card client-auth-card">
        <h1>{reset ? "Set a new password" : "Forgot password?"}</h1>
        <p>{reset ? "Choose a new password for your NestWise account." : "Enter your account email to receive a password reset link."}</p>
        {reset && !code ? (
          <p className="alert alert-error" role="alert">A reset link is required.</p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {reset ? (
              <PasswordField label="New password" name="password" autoComplete="new-password" value={password}
                onChange={({ target }) => setPassword(target.value)} minLength={minimum} maxLength={128}
                hint={`Use at least ${minimum} characters.`} required />
            ) : (
              <label>
                <span>Email address</span>
                <input type="email" name="email" value={email} autoComplete="username"
                  onChange={({ target }) => setEmail(target.value)} maxLength={190} required />
              </label>
            )}
            {error && <p className="alert alert-error" role="alert">{error}</p>}
            {notice && <p className="alert alert-success" role="status">{notice}</p>}
            <button className="button button-secondary" type="submit" disabled={busy}>
              {busy ? "Please wait…" : reset ? "Reset password" : "Send reset link"}
            </button>
          </form>
        )}
        {reset && <p className="auth-switch"><Link to={resetRequest}>Request a new link</Link></p>}
        <p className="auth-switch"><Link to={signin[area]}>Back to sign in</Link></p>
      </div>
    </section>
  );
}
