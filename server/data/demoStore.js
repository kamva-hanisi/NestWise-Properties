import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { agents, properties } from "./properties.js";
import { listingDefaults, photoIds, prepareListing, publicListing, RequestError } from "../listings.js";
import { defaultSiteSettings } from "../../shared/siteSettings.js";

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
    const next = (await updater(current)) || current;
    const temporaryFile = `${filename}.${process.pid}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
    await rename(temporaryFile, filename);
    return next;
  });

  pendingWrite = write.catch(() => {});
  return write;
}

export const initialize = async () => {};
export const readSiteSettings = async () => ({ ...defaultSiteSettings, ...(await readStore()).siteSettings });
export const writeSiteSettings = (settings) => updateStore((store) => ({
  ...store, siteSettings: { ...store.siteSettings, ...settings }
}));
export async function readAdminInvitation(hash) {
  const { users } = await readStore();
  const admin = users.find((user) => user.role === "admin" && !user.disabled && !user.passwordHash && user.adminInviteHash === hash);
  return admin ? { email: admin.email, expiresAt: admin.adminInviteExpiresAt } : null;
}
export const readProperties = async () => ((await readStore()).properties || properties).map(listingDefaults);
export const readAgents = async () => agents;

export async function saveListing(id, input) {
  let listing;
  await updateStore((store) => {
    store.properties ||= properties.map(listingDefaults);
    store.photos ||= {};
    const current = store.properties.find((property) => property.id === id);
    if (id && !current) throw new RequestError(404, "Listing not found.");
    if (!id && input?.ownerPostId && store.properties.some((property) => property.ownerPostId === input.ownerPostId)) {
      throw new RequestError(409, "This owner submission already has a listing.");
    }

    const prepared = prepareListing(input, current, store.ownerPosts || []);
    const propertyId = id || Math.max(0, ...store.properties.map((property) => property.id)) + 1;
    listing = { ...prepared.listing, id: propertyId };
    const retained = photoIds(listing.photos);
    for (const photoId of photoIds(current?.photos || [])) {
      if (!retained.includes(photoId)) delete store.photos[photoId];
    }
    for (const photo of prepared.uploads) {
      store.photos[photo.id] = { propertyId, mime: photo.mime, content: photo.content.toString("base64") };
    }

    if (current) store.properties[store.properties.indexOf(current)] = listing;
    else store.properties.push(listing);
  });
  return listing;
}

export async function readListingPhoto(id, includePrivate = false) {
  const store = await readStore();
  const photo = store.photos?.[id];
  const property = store.properties?.find((item) => item.id === photo?.propertyId);
  if (property && (includePrivate || publicListing(property))) {
    return { mime: photo.mime, content: Buffer.from(photo.content, "base64") };
  }
}
