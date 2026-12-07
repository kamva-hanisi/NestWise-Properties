import { useState } from "react";
import { replyToViewing } from "../services/api.js";
import { todayForViewings } from "../services/viewingDates.js";

export default function ViewingProposal({ booking, onUpdated }) {
  const [requestAnother, setRequestAnother] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function respond(decision) {
    setBusy(true);
    setError("");
    try {
      const { booking: updated } = await replyToViewing(booking.id, { decision, revision: booking.viewing.revision, date, time });
      onUpdated(updated);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="viewing-proposal">
      <div className="auth-actions">
        <button className="button button-secondary" type="button" disabled={busy} onClick={() => respond("accept")}>Accept time</button>
        <button className="button button-ghost" type="button" disabled={busy} aria-expanded={requestAnother} onClick={() => setRequestAnother(!requestAnother)}>
          Suggest another time
        </button>
      </div>
      {requestAnother && <form className="viewing-reply" onSubmit={(event) => { event.preventDefault(); respond("request-another"); }}>
        <label><span>Preferred date</span><input type="date" required min={todayForViewings()} value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label><span>Preferred time (SAST)</span><input type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></label>
        <button className="button button-secondary" type="submit" disabled={busy}>Send preferred time</button>
      </form>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </div>
  );
}
