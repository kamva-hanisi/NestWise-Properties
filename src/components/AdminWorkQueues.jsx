import { useState } from "react";
import { Link } from "react-router-dom";
import { inquiryStatuses, listingStateLabels, ownerSubmissionStatuses } from "../../shared/propertyWorkflow.js";
import { updateAdminInquiry, updateAdminOwnerPost } from "../services/api.js";

function StatusFilter({ title, statuses, value, onChange }) {
  return (
    <label>
      <span>{title}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">All statuses</option>
        {statuses.map((status) => <option key={status}>{status}</option>)}
      </select>
    </label>
  );
}

function UpdateForm({ entry, statuses, onSave, onSaved, ownerReview = false }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const change = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const saved = await onSave(entry.id, change);
      onSaved(saved);
      setMessage("Saved.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="queue-update-form" onSubmit={submit}>
      <label>
        <span>Status</span>
        <select name="status" defaultValue={entry.status} disabled={saving}>
          {!statuses.includes(entry.status) && <option>{entry.status}</option>}
          {statuses.map((status) => (
            <option key={status} disabled={Boolean(entry.listing) && status === "Declined"}>{status}</option>
          ))}
        </select>
      </label>
      {ownerReview && (
        <label>
          <span>Feedback visible to the owner</span>
          <textarea name="reviewNote" maxLength={2000} defaultValue={entry.reviewNote || ""} disabled={saving} />
        </label>
      )}
      <div className="queue-update-actions">
        <button type="submit" className="button button-secondary" disabled={saving}>{saving ? "Saving…" : "Save update"}</button>
        {message && <span className="queue-saved" role="status">{message}</span>}
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </form>
  );
}

export function OwnerReviewQueue({ posts, onSaved }) {
  const [filter, setFilter] = useState("");
  const visible = filter ? posts.filter((post) => post.status === filter) : posts;

  return (
    <section id="owner-submissions" className="detail-panel admin-work-queue">
      <header className="editor-heading">
        <h2>Owner submissions</h2>
        <StatusFilter title="Submission status" statuses={ownerSubmissionStatuses} value={filter} onChange={setFilter} />
      </header>
      {!visible.length && <p className="status">{filter ? "No submissions match this status." : "No owner submissions yet."}</p>}
      {visible.map((post) => (
        <article className="admin-queue-entry" key={post.id}>
          <div className="queue-entry-details">
            <span className="listing-badge">{post.status}</span>
            <h3>{post.title}</h3>
            <p>{post.location} · {post.propertyType} · {post.listingGoal === "rent-out" ? "Rent out" : "Sell"}</p>
            <p>Expected price R {post.expectedPrice}{post.listingGoal === "rent-out" ? " / month" : ""}</p>
            <p><strong>{post.client?.name || "Owner"}</strong>{post.client?.email && ` · ${post.client.email}`}{post.client?.phone && ` · ${post.client.phone}`}</p>
            {post.ownerNotes && <p className="queue-message">{post.ownerNotes}</p>}
            {post.listing ? (
              <Link className="text-link" to="/admin/listings">{listingStateLabels[post.listing.state] || "Linked listing"} · Manage listing</Link>
            ) : post.status !== "Declined" && (
              <Link className="text-link" to={`/admin/listings?owner=${post.id}`}>Create listing draft</Link>
            )}
          </div>
          <UpdateForm entry={post} statuses={ownerSubmissionStatuses} onSave={updateAdminOwnerPost} onSaved={onSaved} ownerReview />
        </article>
      ))}
    </section>
  );
}

export function EnquiryQueue({ inquiries, onSaved }) {
  const [filter, setFilter] = useState("");
  const visible = filter ? inquiries.filter((inquiry) => inquiry.status === filter) : inquiries;

  return (
    <section id="enquiries" className="detail-panel admin-work-queue">
      <header className="editor-heading">
        <h2>Enquiries</h2>
        <StatusFilter title="Enquiry status" statuses={inquiryStatuses} value={filter} onChange={setFilter} />
      </header>
      {!visible.length && <p className="status">{filter ? "No enquiries match this status." : "No public enquiries yet."}</p>}
      {visible.map((inquiry) => (
        <article className="admin-queue-entry" key={inquiry.id}>
          <div className="queue-entry-details">
            <span className="listing-badge">{inquiry.status}</span>
            <h3>{inquiry.name}</h3>
            <p>{inquiry.email}{inquiry.phone && ` · ${inquiry.phone}`}</p>
            {inquiry.property?.title && <p>{inquiry.property.title}</p>}
            <p className="queue-message">{inquiry.message}</p>
          </div>
          <UpdateForm entry={inquiry} statuses={inquiryStatuses} onSave={updateAdminInquiry} onSaved={onSaved} />
        </article>
      ))}
    </section>
  );
}
