import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { signUp } from "../services/api.js";

const initialForm = { name: "", email: "", phone: "", password: "" };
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
    signupTitle: "Owner sign up",
    signupIntro: "Create the website owner account.",
    signUpLabel: "Owner sign up",
    signUpHint: "Setting up the website for the first time?"
  },
  admin: {
    signIn: "/admin/signin", signUp: "/admin/signup", home: "/admin",
    title: "Admin sign in",
    intro: "Use your staff account to manage listings, property submissions, enquiries, and viewings.",
    signUpLabel: "Admin sign up",
    signUpHint: "New admin? Have the setup code from your invitation ready."
  }
};

const returnPaths = {
  client: /^\/(account|submissions|properties\/\d+|post\/(sell|rent))$/,
  admin: /^\/admin(?:\/(?:listings(?:\?owner=\d+)?|settings))?$/,
  owner: /^\/owner(?:\/settings)?$/
};

function AuthPage({ mode, area = "client" }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const isSignup = mode === "signup";
  const isOwner = area === "owner";
  const registeredEmail = isOwner && !isSignup && typeof state?.registeredOwnerEmail === "string"
    ? state.registeredOwnerEmail : "";
  const [form, setForm] = useState(() => ({ ...initialForm, email: registeredEmail }));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isAuthenticated, user, login } = useAuth();
  const page = pages[area];
  const minimumPasswordLength = isOwner ? 12 : 6;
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
      const { name, email, password } = form;
      if (isSignup && isOwner) {
        const { user: owner } = await signUp({ name, email, password }, { area });
        navigate(page.signIn, { replace: true, state: { registeredOwnerEmail: owner.email } });
      } else if (isSignup) {
        const { message, inboxUrl } = await signUp(form, { area });
        navigate("/verify-email/request", { replace: true, state: { email, message, inboxUrl } });
      } else {
        await login({ email, password }, { area });
      }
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
        {registeredEmail && <p className="alert alert-success" role="status">Owner account created. Sign in to open your dashboard.</p>}
        {!isSignup && state?.passwordReset && <p className="alert alert-success" role="status">Password reset. Sign in with your new password.</p>}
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
          {isSignup && area === "client" && (
            <label>
              <span>Phone number (optional)</span>
              <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={change} maxLength={40} />
            </label>
          )}
          <PasswordField label="Password" name="password" autoComplete={isSignup ? "new-password" : "current-password"}
            value={form.password} onChange={change} minLength={isSignup ? minimumPasswordLength : undefined}
            maxLength={isSignup ? 128 : undefined}
            hint={isSignup ? `Use at least ${minimumPasswordLength} characters.` : undefined} required />
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>
            {submitting ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>
        {isSignup ? (
          <p className="field-hint">See how we use your details in our <Link to="/privacy">privacy notice</Link>.</p>
        ) : (
          <p className="auth-switch"><Link to={`/forgot-password?area=${area}`} state={{ email: form.email }}>Forgot password?</Link></p>
        )}
        {!isSignup && area === "client" && (
          <p className="auth-switch"><Link to="/verify-email/request" state={{ email: form.email }}>Resend verification email</Link></p>
        )}
        {isSignup || area === "client" ? (
          <p className="auth-switch">
            {isSignup ? "Already have an account?" : "Need an account?"}{" "}
            <Link to={isSignup ? page.signIn : page.signUp} state={state}>{isSignup ? "Sign in" : "Sign up"}</Link>
          </p>
        ) : (
          <div className="management-signup">
            <p>{page.signUpHint}</p>
            <Link className="button button-ghost" to={page.signUp}>{page.signUpLabel}</Link>
          </div>
        )}
      </div>
    </section>
  );
}

export default AuthPage;
