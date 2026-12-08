import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionLifetime = 24 * 60 * 60 * 1000;

export function sessionTokens(secret, clock = Date.now) {
  const signatureFor = (payload) => createHmac("sha256", secret).update(payload).digest("base64url");

  return {
    signToken(user) {
      const payload = Buffer.from(JSON.stringify({
        userId: user.id, sessionVersion: user.sessionVersion ?? 0, issuedAt: clock()
      })).toString("base64url");
      return `${payload}.${signatureFor(payload)}`;
    },

    verifyToken(token) {
      if (typeof token !== "string") return null;
      const [payload, signature, extra] = token.split(".");
      if (!payload || !signature || extra !== undefined) return null;
      const received = Buffer.from(signature);
      const expected = Buffer.from(signatureFor(payload));
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

      try {
        const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        const age = clock() - session.issuedAt;
        return Number.isSafeInteger(session.userId) && Number.isSafeInteger(session.issuedAt)
          && age >= 0 && age < sessionLifetime ? session : null;
      } catch {
        return null;
      }
    }
  };
}
