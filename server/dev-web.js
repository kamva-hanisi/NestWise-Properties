import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "vite";

const vite = await createServer();
const healthUrl = new URL("/api/health", vite.config.server.proxy["/api"]);
const startupTimeout = AbortSignal.timeout(45_000);

try {
  while (true) {
    const healthy = await fetch(healthUrl, {
      signal: AbortSignal.any([startupTimeout, AbortSignal.timeout(1_000)])
    }).then(async (response) => {
      const health = await response.json();
      return response.ok && health.status === "ok" && health.app === "NestWise Properties API";
    }).catch(() => false);
    if (healthy) break;

    await delay(250, undefined, { signal: startupTimeout });
  }

  await vite.listen();
  vite.printUrls();
  vite.bindCLIShortcuts({ print: true });
} catch (error) {
  await vite.close();
  if (!startupTimeout.aborted) throw error;
  console.error(`The NestWise API did not respond at ${healthUrl}. Check the API output above.`);
  process.exitCode = 1;
}
