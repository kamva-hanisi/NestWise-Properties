import { formatSlot } from "./viewings.js";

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

  try {
    const response = await send("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": POSTMARK_SERVER_TOKEN
      },
      body: JSON.stringify({
        From: BOOKING_EMAIL_FROM,
        To: client.email,
        Subject: "Your NestWise property request was updated",
        TextBody: text,
        MessageStream: "outbound"
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (response.ok && (await response.json()).ErrorCode === 0) {
      return POSTMARK_SERVER_TOKEN === "POSTMARK_API_TEST" ? "test" : "sent";
    }
  } catch {
    // The saved request stays visible even if the provider is unavailable.
  }
  return "failed";
}
