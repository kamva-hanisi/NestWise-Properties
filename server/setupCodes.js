import { createHash, timingSafeEqual } from "node:crypto";

export const codePattern = /^[a-f0-9]{64}$/;
export const codeHash = (code) => createHash("sha256").update(code).digest("hex");

export function matchesCode(code, hash) {
  return typeof code === "string" && codePattern.test(code) && typeof hash === "string" && codePattern.test(hash)
    && timingSafeEqual(Buffer.from(codeHash(code), "hex"), Buffer.from(hash, "hex"));
}

export function isPrivateAuthSecret(value) {
  return Boolean(value?.trim()) && !["nestwise-dev-secret-change-me", "demo-secret-change-me"].includes(value);
}
