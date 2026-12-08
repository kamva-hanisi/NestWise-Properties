export async function sendPostmarkEmail({ to, subject, text, demo, privateLink }, send = fetch) {
  const { POSTMARK_SERVER_TOKEN, BOOKING_EMAIL_FROM } = process.env;
  if (demo || !POSTMARK_SERVER_TOKEN || !BOOKING_EMAIL_FROM) return "unconfigured";

  try {
    const response = await send("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": POSTMARK_SERVER_TOKEN
      },
      body: JSON.stringify({
        From: BOOKING_EMAIL_FROM,
        To: to,
        Subject: subject,
        TextBody: text,
        MessageStream: "outbound",
        ...(privateLink && { TrackOpens: false, TrackLinks: "None" })
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "error"
    });
    if (response.ok && (await response.json()).ErrorCode === 0) {
      return POSTMARK_SERVER_TOKEN === "POSTMARK_API_TEST" ? "test" : "sent";
    }
  } catch {
    // An invitation or booking stays available when email delivery fails.
  }
  return "failed";
}
