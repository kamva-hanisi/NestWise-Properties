import { sendPostmarkEmail } from "./postmark.js";

export function adminInvitationUrl() {
  let url;
  try {
    url = new URL("/admin/signup", process.env.SITE_URL);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    return null;
  }
  return url.href;
}

export async function sendAdminInvitationEmail({ admin, url, code, siteName, demo }, send = fetch) {
  const { POSTMARK_SERVER_TOKEN, BOOKING_EMAIL_FROM } = process.env;
  if (demo || !POSTMARK_SERVER_TOKEN || !BOOKING_EMAIL_FROM) return "unconfigured";
  if (!url) return "site-url";

  const text = [
    `Hello ${admin.name},`,
    `The website owner invited you to join ${siteName} as an admin.`,
    "Open the signup page and enter your name, the email address and setup code below, and a password.",
    `Sign up: ${url}`,
    `Email address: ${admin.email}\nSetup code: ${code}`,
    "The setup code expires in 48 hours and can be used once."
  ].join("\n\n");

  return sendPostmarkEmail({
    to: admin.email,
    subject: `Your admin invitation to ${siteName.replace(/\s+/g, " ")}`,
    text,
    demo,
    privateLink: true
  }, send);
}
