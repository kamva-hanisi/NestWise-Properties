import { formatSlot } from "./viewings.js";
import { sendPostmarkEmail } from "./postmark.js";

const emailPattern = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export async function sendBookingEmail({ booking, client, property, demo }, send = fetch) {
  if (!client || client.preferences?.emailUpdates === false || !emailPattern.test(client.email)) return "skipped";
  const { POSTMARK_SERVER_TOKEN, BOOKING_EMAIL_FROM, SITE_URL } = process.env;
  if (demo || !POSTMARK_SERVER_TOKEN || !BOOKING_EMAIL_FROM) return "unconfigured";

  const title = property?.title || "your NestWise property";
  const accountUrl = SITE_URL ? `${SITE_URL.replace(/\/$/, "")}/account` : "";
  const text = [
    `There is an update to your ${booking.action} request for ${title}.`,
    `Status: ${booking.status}`,
    booking.viewing?.slot && `Viewing: ${formatSlot(booking.viewing.slot)}`,
    booking.viewing?.note,
    booking.status === "Alternative proposed" && "Open My Requests to accept this time or suggest another.",
    accountUrl ? `My Requests: ${accountUrl}` : "You can see your request in your NestWise account."
  ].filter(Boolean).join("\n\n");

  return sendPostmarkEmail({ to: client.email, subject: "Your NestWise property request was updated", text, demo }, send);
}
