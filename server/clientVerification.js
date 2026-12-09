import { randomBytes } from "node:crypto";
import { emailConfigured, emailLink, sendEmail } from "./email.js";
import { RequestError } from "./listings.js";
import { codeHash } from "./setupCodes.js";

const lifetime = 24 * 60 * 60 * 1000;
const cooldown = 2 * 60 * 1000;

export function clientVerification(demo) {
  const link = emailLink("/verify-email");
  if (!emailConfigured(demo) || !link) {
    throw new RequestError(503, "Verification email is unavailable. Contact NestWise for help.");
  }
  const code = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + lifetime);
  link.hash = new URLSearchParams({ code }).toString();
  return {
    hash: codeHash(code),
    expiresAt,
    cooldownBoundary: new Date(expiresAt.getTime() - cooldown),
    send: (email) => sendEmail({
      to: email,
      subject: "Verify your NestWise email",
      text: `Open this link to verify your NestWise account: ${link.href}\n\nThe link expires in 24 hours. Confirm only if you created the account. If you didn't sign up, you can ignore this message.`,
      demo,
      privateLink: true
    })
  };
}

export function markEmailVerified(user) {
  user.emailVerificationRequired = false;
  user.emailVerificationHash = null;
  user.emailVerificationExpiresAt = null;
}
