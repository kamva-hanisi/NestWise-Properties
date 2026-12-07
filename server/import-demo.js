import "dotenv/config";
import { readFile } from "node:fs/promises";
import { closeDatabase, importDemoData, initialize } from "./data/store.js";
import { RequestError } from "./listings.js";

try {
  const filename = process.env.DB_FILE || new URL("./data/db.json", import.meta.url);
  const snapshot = JSON.parse(await readFile(filename, "utf8"));
  if (!snapshot || !Array.isArray(snapshot.users)) throw new RequestError(400, "Invalid NestWise demo file.");
  await initialize();
  await importDemoData(snapshot);
  console.log("Demo records imported into PostgreSQL. The original demo file is still available.");
} catch (error) {
  const message = error instanceof RequestError
    ? error.message
    : `Demo import did not finish (${error.code || error.name}). Verify the database settings and demo file.`;
  console.error(message);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
