import concurrently from "concurrently";
import { createServer } from "node:net";
import { mailpitInboxUrl, mailpitSiteUrl } from "./email.js";

const inbox = new URL(mailpitInboxUrl);
const site = new URL(mailpitSiteUrl);
const apiPort = 5001;
const smtpPort = 1025;
const ports = [Number(site.port), apiPort, Number(inbox.port), smtpPort];

function portAvailable(port) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, site.hostname, () => probe.close(() => resolve(true)));
  });
}

async function readHealth(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500), redirect: "error" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function mailpitStackRunning() {
  const [web, api, mailbox] = await Promise.all([
    readHealth(new URL("/api/health", site)),
    readHealth(`http://${site.hostname}:${apiPort}/api/health`),
    readHealth(new URL("/api/v1/info", inbox))
  ]);
  return [web, api].every((health) =>
    health?.status === "ok" && health.app === "NestWise Properties API" && health.emailMode === "mailpit"
  ) && typeof mailbox?.Version === "string";
}

function printLinks() {
  console.log(`NestWise owner sign-in: ${mailpitSiteUrl}/owner/signin`);
  console.log(`Mailpit inbox: ${mailpitInboxUrl}`);
}

const available = await Promise.all(ports.map(portAvailable));
const unavailable = ports.filter((_port, index) => !available[index]);

if (unavailable.length && await mailpitStackRunning()) {
  console.log("NestWise with Mailpit is already running.");
  printLinks();
} else if (unavailable.length) {
  console.error(`NestWise could not start because these local ports are unavailable: ${unavailable.join(", ")}.`);
  console.error("If NestWise is already starting, wait a moment and try again. Otherwise, stop the services using those ports first.");
  process.exitCode = 1;
} else {
  const env = { PORT: String(apiPort) };
  const { result } = concurrently([
    {
      name: "mailpit",
      command: `mailpit --listen ${inbox.host} --smtp ${inbox.hostname}:${smtpPort} --disable-version-check`,
      env: { MP_SMTP_FORWARD_CONFIG: "", MP_SMTP_RELAY_CONFIG: "", MP_SMTP_RELAY_ALL: "false" }
    },
    { name: "api", command: "node --watch server/index.js --mailpit", env },
    {
      name: "web",
      command: `vite --host ${site.hostname} --port ${site.port} --strictPort`,
      env: { ...env, VITE_API_BASE_URL: "/api" }
    }
  ], { killOthersOn: ["failure", "success"] });

  printLinks();

  try {
    await result;
  } catch {
    process.exitCode = 1;
  }
}
