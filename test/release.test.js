import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import pg from "pg";
import { sessionLifetime, sessionTokens } from "../server/sessionTokens.js";
import { listingMetadata, robots, sitemap } from "../server/searchMetadata.js";
import { rateLimit } from "../server/rateLimits.js";

test("sessions expire and altered tokens are rejected", () => {
  let now = 1_800_000_000_000;
  const { signToken, verifyToken } = sessionTokens("test secret", () => now);
  const token = signToken({ id: 42, sessionVersion: 3 });
  assert.equal(verifyToken(token).sessionVersion, 3);
  assert.equal(verifyToken(token + "a"), null);
  now += sessionLifetime - 1;
  assert.equal(verifyToken(token).userId, 42);
  now += 1;
  assert.equal(verifyToken(token), null);
});

test("search metadata escapes listing content and indexes published listings", () => {
  const origin = "https://nestwise.example.test";
  const listings = [
    { id: 1, state: "published", title: "Home & Garden", description: '<img src=x> "view"', image: "/images/house 2.jpg" },
    { id: 2, state: "draft" }, { id: 3, state: "sold" }
  ];
  const xml = sitemap(origin, listings);
  assert.ok(xml.includes(origin + "/properties/1"));
  assert.ok(!xml.includes("/properties/2"));
  assert.ok(!xml.includes("/properties/3"));
  assert.match(robots(origin, false), /Disallow: \/admin/);
  assert.match(robots(origin, true), /Disallow: \/\n$/);
  const head = listingMetadata('<head><title>Default</title><meta name="description" content="Default" /></head>',
    listings[0], "NestWise", origin);
  assert.match(head, /Home &amp; Garden \| NestWise/);
  assert.match(head, /&lt;img src=x&gt; &quot;view&quot;/);
  assert.match(head, /house%202.jpg/);
  assert.match(head, /rel="canonical"/);
});

test("a request limit applies per client and recovers after its window", () => {
  let now = 1000;
  let passed = 0;
  const limit = rateLimit({ max: 2, windowMs: 2000, message: "Try again later.", clock: () => now });
  const results = [];
  const send = {
    set(name, value) { results.push([name, value]); return this; },
    status(value) { results.push(value); return this; },
    json(value) { results.push(value); }
  };
  const attempt = (ip) => limit({ ip }, send, () => { passed += 1; });
  attempt("source-a");
  attempt("source-a");
  attempt("source-a");
  attempt("source-b");
  assert.equal(passed, 3);
  assert.deepEqual(results, [["Retry-After", "2"], 429, { message: "Try again later." }]);
  now += 2000;
  attempt("source-a");
  assert.equal(passed, 4);
});

async function freePort() {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

const database = process.env.TEST_DATABASE_URL;

test("production signup, recovery, invitations and bookings", {
  skip: database ? false : "Set TEST_DATABASE_URL to run the PostgreSQL integration check.",
  timeout: 60_000
}, async (t) => {
  const schema = "nestwise_test_" + randomBytes(8).toString("hex");
  const pool = new pg.Pool({ connectionString: database });
  const directory = await mkdtemp(path.join(tmpdir(), "nestwise-email-test-"));
  const outbox = path.join(directory, "outbox.jsonl");
  const children = [];
  let schemaCreated = false;
  t.after(async () => {
    try {
      for (const child of children) {
        if (child.exitCode !== null || child.signalCode !== null) continue;
        const closed = once(child, "close");
        child.kill();
        await closed;
      }
      if (schemaCreated) await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await pool.end();
      await rm(outbox, { force: true });
      await rmdir(directory);
    }
  });
  await pool.query(`CREATE SCHEMA ${schema}`);
  schemaCreated = true;

  const capture = String.raw`
    import { appendFile } from "node:fs/promises";
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      if (url !== "https://api.postmarkapp.com/email") return fetchOriginal(url, options);
      await appendFile(process.env.NESTWISE_TEST_OUTBOX, options.body + "\n");
      return new Response(JSON.stringify({ ErrorCode: 0 }));
    };
  `;
  const preload = "data:text/javascript;base64," + Buffer.from(capture).toString("base64");
  const environment = {
    ...process.env, NODE_ENV: "production", DATABASE_URL: database, PGOPTIONS: "-c search_path=" + schema,
    AUTH_SECRET: randomBytes(32).toString("hex"), POSTMARK_SERVER_TOKEN: "test-fixture-only",
    BOOKING_EMAIL_FROM: "sender@example.test", SITE_URL: "https://nestwise.example.test",
    NESTWISE_TEST_OUTBOX: outbox, PGTLS: "false"
  };
  async function start(setup = false) {
    const port = await freePort();
    const origin = "http://127.0.0.1:" + port;
    const args = ["--import", preload, "server/index.js", ...(setup ? ["--owner-setup"] : [])];
    const child = spawn(process.execPath, args, {
      env: { ...environment, PORT: String(port), OWNER_SETUP_PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"], windowsHide: true
    });
    children.push(child);
    let logs = "";
    child.stderr.on("data", (chunk) => { logs += chunk; });
    child.stdout.resume();
    for (let attempt = 0; attempt < 75; attempt++) {
      assert.equal(child.exitCode, null, logs);
      try {
        if ((await fetch(origin + "/api/health", { signal: AbortSignal.timeout(500) })).ok) return origin;
      } catch {}
      await delay(100);
    }
    throw new Error("Test backend did not start. " + logs);
  }
  async function call(origin, route, { body, token, status = 200, method = body ? "POST" : "GET", headers = {} } = {}) {
    const response = await fetch(origin + "/api" + route, {
      method, headers: { ...headers, ...(body && { "Content-Type": "application/json" }),
        ...(token && { Authorization: "Bearer " + token }) },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000)
    });
    const value = await response.json();
    assert.equal(response.status, status, route + " " + (value.message || ""));
    return value;
  }
  async function mailFor(address, subject) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const lines = await readFile(outbox, "utf8").catch((error) => {
        if (error.code === "ENOENT") return "";
        throw error;
      });
      const delivered = lines.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line))
        .find((mail) => mail.To === address && mail.Subject.startsWith(subject));
      if (delivered) return delivered;
      await delay(100);
    }
    throw new Error("The expected test email was not captured.");
  }

  const site = await start();
  const setupSite = await start(true);
  const sample = await readFile("database/sample-catalog.sql", "utf8");
  await pool.query(`SET search_path TO ${schema}; ${sample}; RESET search_path;`);
  const password = "NestWise test pass 87!";
  const owner = { name: "Test Owner", email: "owner@example.test", password };
  await call(site, "/owner/signup", { body: owner, status: 403 });
  await call(setupSite, "/owner/signup", { body: owner, headers: { Origin: "https://other.example.test" }, status: 403 });
  const registered = await call(setupSite, "/owner/signup", { body: owner, status: 201 });
  assert.equal(registered.token, undefined);
  const ownerSession = await call(site, "/owner/signin", { body: owner });
  const policy = { siteName: "NestWise Properties", contactEmail: "office@example.test",
    privacyEmail: "privacy@example.test", retentionNotice: "Approved fixture schedule." };
  const published = await call(site, "/owner/site-settings", { method: "PUT", body: policy, token: ownerSession.token });
  assert.equal(published.settings.privacyEmail, policy.privacyEmail);
  await call(site, "/owner/site-settings", { method: "PUT", body: { siteName: policy.siteName }, token: ownerSession.token });
  assert.equal((await call(site, "/site-settings")).settings.retentionNotice, policy.retentionNotice);

  const admin = { name: "Test Admin", email: "admin@example.test", password };
  const invitation = await call(site, "/owner/admin-invitations", {
    body: { name: admin.name, email: admin.email, sendEmail: true }, token: ownerSession.token, status: 201
  });
  const invitationMail = await mailFor(admin.email, "Your admin invitation");
  assert.ok(invitationMail.TextBody.includes("https://nestwise.example.test/admin/signup"));
  assert.ok(invitationMail.TextBody.includes(invitation.code));
  const staff = await call(site, "/admin/signup", { body: { ...admin, code: invitation.code }, status: 201 });
  await call(site, "/admin/signup", { body: { ...admin, code: invitation.code }, status: 403 });
  await call(site, "/owner/dashboard", { token: staff.token, status: 403 });

  const client = { name: "Test Client", email: "client@example.test", password };
  const pending = await call(site, "/auth/signup", { body: client, status: 201 });
  assert.equal(pending.token, undefined);
  await call(site, "/auth/signin", { body: client, status: 403 });
  const verification = await mailFor(client.email, "Verify your NestWise email");
  assert.ok(verification.TextBody.includes("https://nestwise.example.test/verify-email"));
  const verifyCode = verification.TextBody.match(/#code=([a-f0-9]{64})/)?.[1];
  assert.ok(verifyCode);
  await call(site, "/auth/email-verification/confirm", { body: { code: verifyCode, password: "wrong password" }, status: 401 });
  const customer = await call(site, "/auth/email-verification/confirm", { body: { code: verifyCode, password } });
  await call(site, "/auth/email-verification/confirm", { body: { code: verifyCode, password }, status: 400 });
  assert.equal(customer.user.email, client.email);
  const legacy = { name: "Existing Client", email: "existing@example.test", password };
  await pool.query(`INSERT INTO ${schema}.users (id, name, email, password_hash, role)
    SELECT 900001, $1, $2, password_hash, 'client' FROM ${schema}.users WHERE email = $3`,
  [legacy.name, legacy.email, client.email]);
  await call(site, "/auth/signin", { body: legacy });
  const viewing = await call(site, "/bookings", { body: { propertyId: 1, action: "viewing" }, token: customer.token, status: 201 });
  const date = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const change = await call(site, "/admin/bookings/" + viewing.booking.id, {
    method: "PATCH", body: { status: "Viewing scheduled", slot: date + "T10:00" }, token: staff.token
  });
  assert.equal(change.booking.status, "Viewing scheduled");
  await mailFor(client.email, "Your NestWise property request");
  const purchase = await call(site, "/bookings", { body: {
    propertyId: 1, action: "buy", personalDetails: { idNumber: "test-identity", monthlyIncome: "100", moveInDate: date },
    emergencyContact: { name: "Fixture Contact" }
  }, token: customer.token, status: 201 });
  assert.equal(purchase.booking.personalDetails.idNumber, undefined);
  assert.equal(purchase.booking.personalDetails.monthlyIncome, undefined);
  assert.deepEqual(purchase.booking.emergencyContact, {});
  await call(site, "/bookings", { body: { propertyId: 1, action: "rent" }, token: customer.token, status: 400 });

  const recovery = "/auth/password-reset";
  const known = await call(site, recovery + "/request", { body: { email: client.email }, status: 202 });
  const unknown = await call(site, recovery + "/request", { body: { email: "unknown@example.test" }, status: 202 });
  assert.deepEqual(known, unknown);
  const resetMail = await mailFor(client.email, "Reset your NestWise password");
  const code = resetMail.TextBody.match(/#code=([a-f0-9]{64})/)?.[1];
  assert.ok(code);
  const newPassword = "A different test password 92!";
  await call(site, recovery + "/confirm", { body: { code, password: newPassword } });
  await call(site, recovery + "/confirm", { body: { code, password }, status: 400 });
  await call(site, "/auth/me", { token: customer.token, status: 401 });
  const newSession = await call(site, "/auth/signin", { body: { ...client, password: newPassword } });
  assert.equal(newSession.user.email, client.email);
  const changed = await call(site, "/auth/password", {
    body: { currentPassword: newPassword, newPassword: password }, method: "PATCH", token: newSession.token
  });
  await call(site, "/auth/me", { token: newSession.token, status: 401 });
  await call(site, "/auth/me", { token: changed.token });

  const sitemapResponse = await fetch(site + "/sitemap.xml");
  assert.equal(sitemapResponse.status, 200);
  assert.match(await sitemapResponse.text(), /nestwise.example.test\/properties\/1/);
  const page = await fetch(site + "/properties/1");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<meta property="og:title" content="Family Home/);

  const enquiry = { name: "Test Enquiry", email: "enquiry@example.test", message: "Is the listing available?" };
  for (let i = 0; i < 10; i++) {
    await call(site, "/inquiries", { body: enquiry, status: 201 });
  }
  const throttled = await fetch(site + "/api/inquiries", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(enquiry)
  });
  assert.equal(throttled.status, 429);
  assert.ok(Number(throttled.headers.get("Retry-After")) > 0);
});
