import { sendPostmarkEmail } from "./postmark.js";

export const mailpitMode = process.argv.includes("--mailpit");
export const mailpitInboxUrl = "http://127.0.0.1:8025";
export const mailpitSiteUrl = "http://127.0.0.1:5173";

export const emailSiteUrl = () => mailpitMode
  ? mailpitSiteUrl
  : (process.env.SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL);

export function emailLink(pathname) {
  try {
    const url = new URL(pathname, emailSiteUrl());
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return !mailpitMode && (url.protocol !== "https:" || local || url.username || url.password) ? null : url;
  } catch {
    return null;
  }
}

export function emailConfigured(demo) {
  return !demo && (mailpitMode || Boolean(process.env.POSTMARK_SERVER_TOKEN && process.env.BOOKING_EMAIL_FROM));
}

export async function sendEmail(message, send = fetch) {
  if (!emailConfigured(message.demo)) return "unconfigured";
  if (!mailpitMode) return sendPostmarkEmail(message, send);

  try {
    const response = await send(`${mailpitInboxUrl}/api/v1/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        From: { Name: "NestWise", Email: "nestwise@example.test" },
        To: [{ Email: message.to }],
        Subject: message.subject,
        Text: message.text
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "error"
    });
    return response.ok ? "mailpit" : "failed";
  } catch {
    return "failed";
  }
}
