import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLinkCode } from "../hooks/useLinkCode.js";
import { requestEmailVerification } from "../services/api.js";

export default function EmailVerification({ confirm = false }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const code = useLinkCode(confirm);
  const [email, setEmail] = useState(typeof state?.email === "string" ? state.email : "");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState(state?.message || "");
  const [inboxUrl, setInboxUrl] = useState(state?.inboxUrl || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (confirm) {
        await verifyEmail({ code, password });
        navigate("/account", { replace: true });
      } else {
        const result = await requestEmailVerification(email);
        setNotice(result.message);
        setInboxUrl(result.inboxUrl || "");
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
        <h1>{confirm ? "Verify your email" : "Check your email"}</h1>
        <p>{confirm ? "Enter the password you chose at signup to verify your email and sign in." : "Use the link in your welcome email, or request a fresh verification link below."}</p>
        {confirm && !code ? (
          <p className="alert alert-error" role="alert">A verification link is required.</p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {confirm ? (
              <PasswordField label="Signup password" name="password" autoComplete="current-password" value={password}
                onChange={({ target }) => setPassword(target.value)} required />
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
              {busy ? "Please wait…" : confirm ? "Verify email and sign in" : "Send verification link"}
            </button>
          </form>
        )}
        {inboxUrl && <p className="auth-switch"><a href={inboxUrl} target="_blank" rel="noreferrer">Open Mailpit test inbox</a></p>}
        {confirm && <p className="auth-switch"><Link to="/verify-email/request">Request a new link</Link></p>}
        {confirm && <p className="auth-switch"><Link to="/forgot-password?area=client">Forgot password?</Link></p>}
        <p className="auth-switch"><Link to="/signin">Back to sign in</Link></p>
      </div>
    </section>
  );
}
