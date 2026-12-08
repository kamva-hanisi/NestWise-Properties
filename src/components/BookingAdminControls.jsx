import { useState } from "react";
import { retryBookingEmail, updateBookingStatus } from "../services/api.js";
import { formatViewingSlot, todayForViewings } from "../services/viewingDates.js";

const options = [
  "Pending agent review", "Viewing scheduled", "Alternative proposed", "Approved", "Completed", "Declined"
];
const deliveryStatus = {
  sent: "Email sent", mailpit: "Email captured in Mailpit", failed: "Email delivery failed", pending: "Email pending",
  skipped: "Client email updates are off or unavailable", unconfigured: "Email delivery is not configured",
  test: "Test email accepted"
};

export default function BookingAdminControls({ booking, onUpdated }) {
  const viewing = booking.viewing || {};
  const [status, setStatus] = useState(booking.status);
  const [slot, setSlot] = useState(viewing.slot || (booking.viewingDate && viewing.preferredTime
    ? `${booking.viewingDate}T${viewing.preferredTime}` : ""));
  const [note, setNote] = useState(viewing.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isViewing = booking.action === "viewing";
  const schedule = isViewing && ["Viewing scheduled", "Alternative proposed"].includes(status);
  const canRetry = viewing.email === "failed"
    || (viewing.email === "pending" && Date.now() - Date.parse(viewing.emailAttemptedAt) > 30_000);

  async function save(event) {
    event.preventDefault();
    await run(() => updateBookingStatus(booking.id, { status, slot, note, revision: viewing.revision || 0 }));
  }

  async function run(operation) {
    setBusy(true);
    setError("");
    try {
      const result = await operation();
      onUpdated(result.booking);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="viewing-admin-controls" onSubmit={save}>
      {viewing.slot && <p>{booking.status === "Alternative proposed" ? "Proposed" : "Viewing"}: {formatViewingSlot(viewing.slot)}</p>}
      <label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} disabled={busy}>
        {options.filter((option) => isViewing || option !== "Alternative proposed").map((option) => <option key={option}>{option}</option>)}
        {!options.includes(booking.status) && <option>{booking.status}</option>}
      </select></label>
      {schedule && (
        <>
          <label><span>Viewing date and time (SAST)</span>
            <input type="datetime-local" min={todayForViewings() + "T00:00"} value={slot} required disabled={busy} onChange={(event) => setSlot(event.target.value)} />
          </label>
          <label><span>Note to client</span><textarea rows="2" maxLength="500" disabled={busy} value={note} onChange={(event) => setNote(event.target.value)} /></label>
        </>
      )}
      <button className="button button-secondary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save update"}</button>
      {deliveryStatus[viewing.email] && <p className="field-hint">{deliveryStatus[viewing.email]}</p>}
      {canRetry && (
        <button type="button" className="text-button" disabled={busy} onClick={() => run(() => retryBookingEmail(booking.id))}>Retry email</button>
      )}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </form>
  );
}
