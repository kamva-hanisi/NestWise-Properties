import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { agents, properties } from "./properties.js";

const filename = process.env.DB_FILE || fileURLToPath(new URL("./db.json", import.meta.url));
let pendingWrite = Promise.resolve();

export async function readStore() {
  try {
    return JSON.parse(await readFile(filename, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { users: [], inquiries: [], bookings: [], ownerPosts: [] };
  }
}

export function updateStore(updater) {
  const write = pendingWrite.then(async () => {
    const current = await readStore();
    const next = updater(current) || current;
    const temporaryFile = `${filename}.${process.pid}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
    await rename(temporaryFile, filename);
    return next;
  });

  pendingWrite = write.catch(() => {});
  return write;
}

export const readProperties = async () => properties;
export const readAgents = async () => agents;
