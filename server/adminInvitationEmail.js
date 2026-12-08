import { emailConfigured, emailLink, sendEmail } from "./email.js";

export function adminInvitationUrl() {
  return emailLink("/admin/signup")?.href ?? null;
}

export async function sendAdminInvitationEmail({ admin, url, code, siteName, demo }, send = fetch) {
  if (!emailConfigured(demo)) return "unconfigured";
  if (!url) return "site-url";

  const text = [
    `Hello ${admin.name},`,
    `The website owner invited you to join ${siteName} as an admin.`,
    "Open the signup page and enter your name, the email address and setup code below, and a password.",
    `Sign up: ${url}`,
    `Email address: ${admin.email}\nSetup code: ${code}`,
    "The setup code expires in 48 hours and can be used once."
  ].join("\n\n");

  return sendEmail({
    to: admin.email,
    subject: `Your admin invitation to ${siteName.replace(/\s+/g, " ")}`,
    text,
    demo,
    privateLink: true
  }, send);
}
