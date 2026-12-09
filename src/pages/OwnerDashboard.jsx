import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import PasswordField from "../components/PasswordField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createAdminInvitation, getOwnerDashboard, removeAdminAccount, saveAdminAccount, saveSiteSettings } from "../services/api.js";

const newAdmin = { name: "", email: "", password: "", disabled: false, setup: "invite" };
const invitationStatuses = {
  sent: "Invitation sent to",
  mailpit: "Invitation captured in Mailpit for"
};
const deliveryMessages = {
  test: "Postmark accepted the test email. Share the invitation details below with the recipient.",
  unconfigured: "Live email delivery needs a Postmark Server API token and a verified sender. You can share the invitation details below.",
  "site-url": "Set SITE_URL to the public HTTPS website address to email invitations. You can share the details below.",
  failed: "The email provider did not confirm the send. You can share the invitation details below."
};

function adminStatus(admin) {
  if (admin.disabled) return "Disabled";
  if (!admin.pending) return "Active";
  if (!admin.inviteExpiresAt) return "Needs invitation";
  return Date.parse(admin.inviteExpiresAt) > Date.now() ? "Invited" : "Invitation expired";
}

function AdminAccounts({ initialAdmins, inboxUrl }) {
  const [admins, setAdmins] = useState(initialAdmins);
  const [form, setForm] = useState(newAdmin);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [invitation, setInvitation] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");
  const nameInput = useRef(null);
  const busy = saving || removingId !== null;
  const sendLabel = inboxUrl ? "Send test invitation" : "Send invitation";
  const resendLabel = inboxUrl ? "Send new test invitation" : "Send new invitation";

  function edit(admin) {
    setForm(admin ? { ...admin, password: "" } : newAdmin);
    setError("");
    setNotice("");
    setInvitation(null);
    setCopyStatus("");
    nameInput.current?.focus();
  }

  function change({ target }) {
    setForm((current) => ({ ...current, [target.name]: target.type === "checkbox" ? target.checked : target.value }));
  }

  async function save({ id, name, email, password, disabled, setup }, sendEmail) {
    setSaving(true);
    setNotice("");
    setError("");
    setInvitation(null);
    setCopyStatus("");
    try {
      const payload = { name, email };
      const isInvitation = !id && setup === "invite";
      if (isInvitation) {
        payload.sendEmail = sendEmail;
      } else {
        if (id) payload.disabled = disabled;
        if (!id || password) payload.password = password;
      }
      const { admin, code, url, delivery, inboxUrl } = isInvitation ? await createAdminInvitation(payload) : await saveAdminAccount(payload, id);
      setAdmins((current) => current.some((item) => item.id === admin.id)
        ? current.map((item) => item.id === admin.id ? admin : item)
        : [...current, admin]);
      setForm(newAdmin);
      if (code) {
        const signupUrl = url || new URL("/admin/signup", window.location.origin).href;
        setInvitation({ adminId: admin.id, url: signupUrl, code, email: admin.email, delivery, inboxUrl });
      } else {
        setNotice(id ? "Admin account updated." : "Admin account created.");
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(admin) {
    const confirmed = window.confirm(
      `Remove ${admin.name} (${admin.email})? This deletes the account and any property requests submitted through it.`
    );
    if (!confirmed) return;

    setRemovingId(admin.id);
    setError("");
    setNotice("");
    try {
      const { message } = await removeAdminAccount(admin.id);
      setAdmins((current) => current.filter(({ id }) => id !== admin.id));
      setForm((current) => current.id === admin.id ? newAdmin : current);
      setInvitation((current) => current?.adminId === admin.id ? null : current);
      setCopyStatus("");
      setNotice(message);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setRemovingId(null);
    }
  }

  async function copyInvitation() {
    const { url, code, email } = invitation;
    try {
      await navigator.clipboard.writeText(`Admin sign up: ${url}\nEmail address: ${email}\nSetup code: ${code}`);
      setCopyStatus("Signup link, email address, and setup code copied.");
    } catch {
      setCopyStatus("Select the signup link and setup code above to copy them.");
    }
  }

  return (
    <section id="admin-accounts" className="detail-panel owner-admin-accounts" aria-labelledby="owner-admins-title">
      <h2 id="owner-admins-title">Admin accounts</h2>
      {inboxUrl && (
        <p>Test invitations appear in the local <a href={inboxUrl} target="_blank" rel="noreferrer">Mailpit inbox</a>.</p>
      )}
      {admins.length === 0 && <p>No admin accounts yet.</p>}
      <ul className="owner-admin-list">
        {admins.map((admin) => (
          <li key={admin.id}>
            <div>
              <strong>{admin.name}</strong>
              <span>{admin.email}</span>
            </div>
            <span className={`listing-badge${admin.disabled ? " owner-admin-disabled" : ""}`}>
              {adminStatus(admin)}
            </span>
            {admin.pending && !admin.disabled && (
              <button className="button button-ghost" type="button" disabled={busy}
                aria-label={`${resendLabel} to ${admin.email}`}
                onClick={() => save({ name: admin.name, email: admin.email, setup: "invite" }, true)}>{resendLabel}</button>
            )}
            <button className="button button-ghost" type="button" disabled={busy}
              aria-label={`Edit ${admin.name}, ${admin.email}`} onClick={() => edit(admin)}>Edit</button>
            <button className="button button-danger" type="button" disabled={busy}
              aria-label={`Remove ${admin.name}, ${admin.email}`} onClick={() => remove(admin)}>
              {removingId === admin.id ? "Removing…" : "Remove"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      <form className="settings-form owner-admin-form" onSubmit={(event) => {
        event.preventDefault();
        if (!busy) save(form, event.nativeEvent.submitter?.value !== "link");
      }}>
        <h3>{form.id ? "Edit admin account" : form.setup === "invite" ? "Invite an admin" : "Add an admin"}</h3>
        <label>
          <span>Full name</span>
          <input ref={nameInput} name="name" value={form.name} onChange={change} maxLength={120} required />
        </label>
        <label>
          <span>Email address</span>
          <input name="email" type="email" value={form.email} onChange={change} maxLength={190} required />
        </label>
        {!form.id && (
          <label>
            <span>Account setup</span>
            <select name="setup" value={form.setup} onChange={change}>
              <option value="invite">Invite by email or link</option>
              <option value="password">Set an initial password</option>
            </select>
          </label>
        )}
        {(form.id || form.setup === "password") && (
          <PasswordField key={form.id ?? "initial-password"} label={form.id ? "New password (optional)" : "Initial password"}
            name="password" value={form.password} onChange={change} autoComplete="new-password"
            minLength={12} maxLength={128} hint="Use at least 12 characters." required={!form.id} />
        )}
        {form.id && (
          <label className="owner-admin-access">
            <input name="disabled" type="checkbox" checked={form.disabled} onChange={change} />
            <span>Disable sign-in</span>
          </label>
        )}
        <div className="auth-actions">
          <button className="button button-secondary" type="submit" disabled={busy}>
            {saving ? "Saving…" : form.id ? "Save admin" : form.setup === "invite" ? sendLabel : "Create admin"}
          </button>
          {!form.id && form.setup === "invite" && (
            <button className="button button-ghost" type="submit" value="link" disabled={busy}>Create setup code</button>
          )}
          {form.id && <button className="button button-ghost" type="button" onClick={() => edit()} disabled={busy}>Cancel</button>}
        </div>
      </form>
      {invitation && (
        <div className="alert alert-success owner-admin-invitation">
          <p role="status">{invitationStatuses[invitation.delivery] || "Invitation created for"} {invitation.email}.</p>
          {deliveryMessages[invitation.delivery] && (
            <p className="alert alert-error" role="alert">{deliveryMessages[invitation.delivery]}</p>
          )}
          <label>
            <span>Signup link</span>
            <input value={invitation.url} readOnly onFocus={(event) => event.target.select()} />
          </label>
          <label>
            <span>Setup code</span>
            <input value={invitation.code} readOnly onFocus={(event) => event.target.select()} />
          </label>
          <div className="auth-actions">
            {invitation.inboxUrl && (
              <a className="button button-ghost" href={invitation.inboxUrl} target="_blank" rel="noreferrer">Open Mailpit inbox</a>
            )}
            <button className="button button-secondary" type="button" onClick={copyInvitation}>Copy invitation details</button>
          </div>
          {copyStatus && <p role="status">{copyStatus}</p>}
          <p>{invitation.inboxUrl
            ? "Use this local signup link and setup code to test registration on this computer."
            : "Share the signup link and setup code privately with the recipient. The code expires in 48 hours."}</p>
        </div>
      )}
    </section>
  );
}

function SiteSettings({ initialSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function change({ target }) {
    setSettings((current) => ({ ...current, [target.name]: target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await saveSiteSettings(settings);
      setSettings(result.settings);
      setNotice("Site settings saved.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="detail-panel settings-form" onSubmit={submit}>
      <h2>Site settings</h2>
      <p>These details appear on the public website.</p>
      <label>
        <span>Site name</span>
        <input name="siteName" value={settings.siteName} onChange={change} maxLength={60} required />
      </label>
      <label>
        <span>Public email address</span>
        <input name="contactEmail" type="email" value={settings.contactEmail} onChange={change} maxLength={190} />
      </label>
      <label>
        <span>Public phone number</span>
        <input name="contactPhone" type="tel" value={settings.contactPhone} onChange={change} maxLength={40} />
      </label>
      <label>
        <span>Office address</span>
        <textarea name="officeAddress" value={settings.officeAddress} onChange={change} maxLength={200} rows={3} />
      </label>
      <label>
        <span>Privacy contact email</span>
        <input name="privacyEmail" type="email" value={settings.privacyEmail} onChange={change} maxLength={190} />
      </label>
      <label>
        <span>Approved data retention periods</span>
        <textarea name="retentionNotice" value={settings.retentionNotice} onChange={change} maxLength={1200} rows={4} />
      </label>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      <button className="button button-secondary" type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save site settings"}
      </button>
    </form>
  );
}

function OwnerOverview({ admins, settings }) {
  const active = admins.filter((admin) => !admin.disabled && !admin.pending).length;
  const invited = admins.filter((admin) => adminStatus(admin) === "Invited").length;
  const disabled = admins.filter((admin) => admin.disabled).length;

  return (
    <>
      <p className="owner-dashboard-site">{settings.siteName}</p>
      <div className="admin-stats owner-admin-stats">
        <div><strong>{active}</strong><span>Active admins</span></div>
        <div><strong>{invited}</strong><span>Pending invitations</span></div>
        <div><strong>{disabled}</strong><span>Disabled admins</span></div>
      </div>
      <Link className="button button-secondary" to="/owner/settings">Open settings</Link>
    </>
  );
}

export default function OwnerDashboard({ settingsPage = false }) {
  const { logout, token } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [failure, setFailure] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setDashboard(null);
    setFailure(null);
    getOwnerDashboard(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setDashboard(data); })
      .catch((error) => { if (!controller.signal.aborted) setFailure(error); });
    return () => controller.abort();
  }, [reload, token]);

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="container owner-topbar">
          <strong>Website owner</strong>
          <nav aria-label="Owner navigation">
            <NavLink to="/owner" end>Dashboard</NavLink>
            <NavLink to="/owner/settings">Settings</NavLink>
            <Link to="/">View website</Link>
            <button className="nav-button" type="button" onClick={logout}>Sign out</button>
          </nav>
        </div>
      </header>
      <main className="section container page-section settings-page">
        <h1 className="owner-dashboard-title">{settingsPage ? "Owner settings" : "Website owner dashboard"}</h1>
        {failure ? (
          <div>
            <p className="alert alert-error" role="alert">{failure.message}</p>
            {failure.status === 401
              ? <button className="button button-secondary" type="button" onClick={logout}>Sign in again</button>
              : <button className="button button-secondary" type="button" onClick={() => setReload((current) => current + 1)}>Retry</button>}
          </div>
        ) : !dashboard ? (
          <p role="status">Loading website details…</p>
        ) : settingsPage ? (
          <div className="settings-grid">
            <AdminAccounts initialAdmins={dashboard.admins} inboxUrl={dashboard.inboxUrl} />
            <SiteSettings initialSettings={dashboard.settings} />
          </div>
        ) : <OwnerOverview admins={dashboard.admins} settings={dashboard.settings} />}
      </main>
    </div>
  );
}
