import "dotenv/config";
import { randomBytes } from "node:crypto";
import { closeDatabase, initialize, issueOwnerSetup } from "./data/store.js";
import { RequestError } from "./listings.js";
import { codeHash, isPrivateAuthSecret } from "./setupCodes.js";

const isLocal = (url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

function setupUrl(site) {
  let url;
  try {
    url = new URL(site);
  } catch {
    throw new RequestError(400, "Enter the website's full URL or configure SITE_URL.");
  }
  if ((url.protocol !== "https:" && !(isLocal(url) && url.protocol === "http:")) || url.username || url.password) {
    throw new RequestError(400, "Use the HTTPS website URL for a buyer's setup link.");
  }
  return new URL("/owner/setup", url);
}

async function verifyLocalLink(url, email, code) {
  let response;
  try {
    response = await fetch(new URL("/api/owner/setup-link", url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(5000),
      redirect: "error"
    });
  } catch {
    throw new RequestError(503, "Could not reach the local site. Start the frontend and PostgreSQL backend, then run this command again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.email !== email) {
    const reason = typeof result?.message === "string" ? result.message : "Check the website URL and API connection.";
    throw new RequestError(503, `The local site did not accept the generated link. ${reason}`);
  }
}

try {
  const [inputEmail = "", site = process.env.SITE_URL] = process.argv.slice(2);
  const email = inputEmail.trim().toLowerCase();
  if (email.length > 190 || !/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(email)) {
    throw new RequestError(400, "Enter the buyer's unused email address.");
  }
  const url = setupUrl(site);
  if (!isPrivateAuthSecret(process.env.AUTH_SECRET)) {
    throw new RequestError(400, "Set a private AUTH_SECRET for the backend before issuing a setup link.");
  }

  const code = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await initialize();
  await issueOwnerSetup({ email, codeHash: codeHash(code), expiresAt });

  if (isLocal(url)) {
    await verifyLocalLink(url, email, code);
    console.log("The local website accepted the setup link.");
  }
  url.hash = new URLSearchParams({ code }).toString();
  console.log(`Share this private link with ${email}. It expires in 48 hours.\n${url.href}`);
} catch (error) {
  console.error(error instanceof RequestError ? error.message : `Could not create the setup link (${error.code || error.name}). Check the PostgreSQL connection.`);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
