import { RequestError } from "./listings.js";

export const bookingStatuses = [
  "Pending agent review", "Viewing scheduled", "Alternative proposed", "Approved", "Completed", "Declined"
];

export function requestedViewing(date, time) {
  if (date && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || !validDate(date))) throw new RequestError(400, "Enter a valid preferred date.");
  if (time && (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !date)) {
    throw new RequestError(400, "Choose a date and valid preferred time.");
  }
  if (time) futureSlot(`${date}T${time}`);
  return time || "";
}

function validDate(value) {
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function futureSlot(slot) {
  if (typeof slot !== "string" || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(slot)
    || !validDate(slot.slice(0, 10)) || new Date(slot + ":00+02:00").getTime() <= Date.now()) {
    throw new RequestError(400, "Choose a future viewing date and time.");
  }
  return slot;
}

function addNote(note = "") {
  if (typeof note !== "string" || note.trim().length > 500) {
    throw new RequestError(400, "Keep viewing notes to 500 characters.");
  }
  return note.trim();
}

export function adminBookingChange(booking, { status, slot, note, revision }) {
  if (!bookingStatuses.includes(status) || (status === "Alternative proposed" && booking.action !== "viewing")) {
    throw new RequestError(400, "Choose a valid request status.");
  }

  const viewing = booking.viewing || {};
  if (revision !== undefined && revision !== (viewing.revision || 0)) {
    throw new RequestError(409, "This request was updated. Refresh before making another change.");
  }

  const scheduling = booking.action === "viewing"
    && ["Viewing scheduled", "Alternative proposed"].includes(status);
  const preserve = booking.action === "viewing" && status === "Completed";
  const nextSlot = scheduling ? futureSlot(slot) : preserve ? viewing.slot || "" : "";
  const nextNote = scheduling ? addNote(note) : preserve ? viewing.note || "" : "";
  if (status === booking.status && nextSlot === (viewing.slot || "") && nextNote === (viewing.note || "")) return false;

  booking.status = status;
  booking.viewing = {
    ...viewing,
    slot: nextSlot,
    note: nextNote,
    revision: (viewing.revision || 0) + 1,
    email: "pending"
  };
  return true;
}

export function clientViewingChange(booking, { decision, revision, date, time }) {
  const viewing = booking.viewing || {};
  if (booking.action !== "viewing" || booking.status !== "Alternative proposed" || revision !== viewing.revision) {
    throw new RequestError(409, "This viewing proposal changed. Refresh your requests to see the latest time.");
  }
  if (decision === "accept") {
    futureSlot(viewing.slot);
    return adminBookingChange(booking, { status: "Viewing scheduled", slot: viewing.slot, note: viewing.note, revision });
  }

  if (decision !== "request-another" || !date || !time) {
    throw new RequestError(400, "Choose a new preferred date and time.");
  }
  requestedViewing(date, time);
  booking.viewingDate = date;
  viewing.preferredTime = time;
  return adminBookingChange(booking, { status: "Pending agent review", revision });
}

export function formatSlot(slot) {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "long", timeStyle: "short", timeZone: "Africa/Johannesburg"
  }).format(new Date(slot + ":00+02:00")) + " (SAST)";
}
