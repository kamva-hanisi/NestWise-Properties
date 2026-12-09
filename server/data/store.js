import pg from "pg";
import { readFile } from "node:fs/promises";
import { randomInt } from "node:crypto";
import { listingDefaults, photoIds, prepareListing, RequestError } from "../listings.js";
import { defaultSiteSettings } from "../../shared/siteSettings.js";

const connection = process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {
  host: process.env.PGHOST || "127.0.0.1",
  port: Number(process.env.PGPORT || process.env.POSTGRES_HOST_PORT || 15432),
  database: process.env.PGDATABASE || "nestwise_properties",
  user: process.env.PGUSER || "nestwise",
  password: process.env.PGPASSWORD
};

const pool = new pg.Pool({
  ...connection,
  ssl: process.env.PGTLS === "true" ? { rejectUnauthorized: true } : undefined,
  max: 10,
  connectionTimeoutMillis: 10_000
});

pool.on("error", (error) => console.error(`NestWise database connection closed (${error.code || error.name}).`));

export const initialize = async () => {
  const schema = await readFile(new URL("../../database/schema.sql", import.meta.url), "utf8");
  await transaction((connection) => connection.query(schema));
};
export const closeDatabase = () => pool.end();

const toIso = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
};

const toSqlDate = (value) => {
  if (!value) return null;
  return new Date(value).toISOString();
};

const mapUser = (row) => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  phone: row.phone || "",
  passwordHash: row.password_hash,
  role: row.role,
  disabled: row.disabled,
  sessionVersion: row.session_version,
  adminInviteHash: row.admin_invite_hash,
  adminInviteExpiresAt: toIso(row.admin_invite_expires_at),
  passwordResetHash: row.password_reset_hash,
  passwordResetExpiresAt: toIso(row.password_reset_expires_at),
  emailVerificationRequired: row.email_verification_required,
  emailVerificationHash: row.email_verification_hash,
  emailVerificationExpiresAt: toIso(row.email_verification_expires_at),
  preferences: {
    emailUpdates: Boolean(row.email_updates),
    smsUpdates: Boolean(row.sms_updates),
    preferredMarket: row.preferred_market || "buy",
    preferredProvince: row.preferred_province || ""
  },
  lastSeenAt: toIso(row.last_seen_at),
  createdAt: toIso(row.created_at)
});

const mapBooking = (row) => ({
  id: Number(row.id),
  userId: Number(row.user_id),
  propertyId: Number(row.property_id),
  action: row.action,
  viewingDate: row.viewing_date || "",
  viewing: row.viewing_details || {},
  message: row.message || "",
  personalDetails: {
    fullName: row.personal_full_name || "",
    email: row.personal_email || "",
    phone: row.personal_phone || "",
    idNumber: row.personal_id_number || "",
    occupation: row.occupation || "",
    employer: row.employer || "",
    monthlyIncome: row.monthly_income || "",
    currentAddress: row.current_address || "",
    moveInDate: row.move_in_date || "",
    householdSize: row.household_size || "",
    notes: row.personal_notes || ""
  },
  financing: {
    method: row.financing_method || "",
    depositReady: Boolean(row.deposit_ready),
    preApproved: Boolean(row.pre_approved)
  },
  emergencyContact: {
    name: row.emergency_name || "",
    phone: row.emergency_phone || "",
    relationship: row.emergency_relationship || ""
  },
  status: row.status,
  createdAt: toIso(row.created_at)
});

const mapInquiry = (row) => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  phone: row.phone || "",
  message: row.message,
  propertyId: row.property_id === null ? null : Number(row.property_id),
  status: row.status,
  createdAt: toIso(row.created_at)
});

const mapOwnerPost = (row) => ({
  id: Number(row.id),
  userId: Number(row.user_id),
  listingGoal: row.listing_goal,
  propertyType: row.property_type,
  title: row.title,
  location: row.location,
  expectedPrice: String(Number(row.expected_price)),
  bedrooms: row.bedrooms || "",
  bathrooms: row.bathrooms || "",
  ownerNotes: row.owner_notes || "",
  contactPreference: row.contact_preference || "phone",
  status: row.status,
  reviewNote: row.review_note || "",
  reviewedAt: toIso(row.reviewed_at),
  createdAt: toIso(row.created_at)
});

const mapProperty = (row) => listingDefaults({
  id: Number(row.id),
  title: row.title,
  location: row.location,
  city: row.city,
  province: row.province,
  type: row.type,
  status: row.status,
  price: Number(row.price),
  beds: Number(row.beds),
  baths: Number(row.baths),
  size: row.size || "",
  area: row.area || "",
  image: row.image || "",
  featured: Boolean(row.featured),
  state: row.state || "published",
  ownerPostId: row.owner_post_id === null ? null : Number(row.owner_post_id),
  description: row.description || "",
  amenities: row.amenities || [],
  photos: row.photos || [],
  revision: Number(row.revision || 0)
});

const mapAgent = (row) => ({
  id: Number(row.id),
  name: row.name,
  role: row.role,
  image: row.image || ""
});

export const readStore = async (connection = pool) => {
  const { rows: users } = await connection.query("SELECT * FROM users ORDER BY created_at ASC");
  const { rows: bookings } = await connection.query("SELECT * FROM bookings ORDER BY created_at DESC");
  const { rows: inquiries } = await connection.query("SELECT * FROM inquiries ORDER BY created_at DESC");
  const { rows: ownerPosts } = await connection.query("SELECT * FROM owner_posts ORDER BY created_at DESC");

  return {
    users: users.map(mapUser),
    bookings: bookings.map(mapBooking),
    inquiries: inquiries.map(mapInquiry),
    ownerPosts: ownerPosts.map(mapOwnerPost)
  };
};

export async function readSiteSettings() {
  const { rows: [settings] } = await pool.query(`
    SELECT site_name AS "siteName", contact_email AS "contactEmail",
      contact_phone AS "contactPhone", office_address AS "officeAddress",
      privacy_email AS "privacyEmail", retention_notice AS "retentionNotice"
    FROM site_settings WHERE id = 1
  `);
  return settings || defaultSiteSettings;
}

export async function writeSiteSettings({ siteName, contactEmail, contactPhone, officeAddress, privacyEmail, retentionNotice }) {
  await pool.query(`
    INSERT INTO site_settings (id, site_name, contact_email, contact_phone, office_address, privacy_email, retention_notice)
    VALUES (1, $1, $2, $3, $4, COALESCE($5::text, ''), COALESCE($6::text, ''))
    ON CONFLICT (id) DO UPDATE SET site_name = EXCLUDED.site_name,
      contact_email = EXCLUDED.contact_email, contact_phone = EXCLUDED.contact_phone,
      office_address = EXCLUDED.office_address, privacy_email = COALESCE($5, site_settings.privacy_email),
      retention_notice = COALESCE($6, site_settings.retention_notice)
  `, [siteName, contactEmail, contactPhone, officeAddress, privacyEmail, retentionNotice]);
}

export async function readAdminInvitation(hash) {
  const { rows: [invitation] } = await pool.query(`
    SELECT email, admin_invite_expires_at AS "expiresAt"
    FROM users WHERE role = 'admin' AND NOT disabled AND password_hash = '' AND admin_invite_hash = $1
  `, [hash]);
  return invitation || null;
}

export const issuePasswordReset = ({ email, area, hash, expiresAt, cooldownBoundary }) => transaction(async (connection) => {
  const { rows } = await connection.query(`
    UPDATE users SET password_reset_hash = $3, password_reset_expires_at = $4
    WHERE LOWER(email) = $1 AND role = $2 AND NOT disabled AND password_hash <> ''
      AND (password_reset_expires_at IS NULL OR password_reset_expires_at <= $5)
    RETURNING email
  `, [email, area, hash, expiresAt, cooldownBoundary]);
  return rows[0]?.email;
});

export const issueClientVerification = ({ email, hash, expiresAt, cooldownBoundary }) => transaction(async (connection) => {
  const { rows } = await connection.query(`
    UPDATE users SET email_verification_hash = $2, email_verification_expires_at = $3
    WHERE LOWER(email) = $1 AND role = 'client' AND NOT disabled AND email_verification_required
      AND (email_verification_expires_at IS NULL OR email_verification_expires_at <= $4)
    RETURNING email
  `, [email, hash, expiresAt, cooldownBoundary]);
  return rows[0]?.email;
});

async function transaction(operation) {
  const connection = await pool.connect();

  try {
    await connection.query("BEGIN");
    await connection.query("SET LOCAL lock_timeout = '10s'");
    await connection.query("SELECT pg_advisory_xact_lock(1381173161)");
    const result = await operation(connection);
    await connection.query("COMMIT");
    return result;
  } catch (error) {
    await connection.query("ROLLBACK");
    if (error.code === "55P03") throw new RequestError(503, "The database is busy. Please try again.");
    throw error;
  } finally {
    connection.release();
  }
}

async function insertRows(connection, table, columns, rows) {
  for (let offset = 0; offset < rows.length; offset += 1000) {
    const batch = rows.slice(offset, offset + 1000);
    const placeholders = batch.map((row, index) =>
      `(${row.map((_, column) => `$${index * row.length + column + 1}`).join(", ")})`
    );
    await connection.query(`INSERT INTO ${table} (${columns}) VALUES ${placeholders.join(", ")}`, batch.flat());
  }
}

async function writeStore(data, connection) {
  await connection.query("DELETE FROM bookings");
  await connection.query("DELETE FROM inquiries");
  await connection.query("DELETE FROM owner_posts");
  await connection.query("DELETE FROM users");

  await insertRows(connection, "users", `id, name, email, phone, password_hash, role,
      email_updates, sms_updates, preferred_market, preferred_province,
      last_seen_at, created_at, disabled, session_version, admin_invite_hash, admin_invite_expires_at,
      password_reset_hash, password_reset_expires_at, email_verification_required,
      email_verification_hash, email_verification_expires_at`, (data.users || []).map((user) => [
    user.id,
    user.name,
    user.email,
    user.phone || "",
    user.passwordHash,
    user.role || "client",
    user.preferences?.emailUpdates ?? true,
    user.preferences?.smsUpdates ?? false,
    user.preferences?.preferredMarket || "buy",
    user.preferences?.preferredProvince || "",
    toSqlDate(user.lastSeenAt),
    toSqlDate(user.createdAt),
    user.disabled ?? false,
    user.sessionVersion ?? 0,
    user.adminInviteHash || null,
    toSqlDate(user.adminInviteExpiresAt),
    user.passwordResetHash || null,
    toSqlDate(user.passwordResetExpiresAt),
    user.emailVerificationRequired ?? false,
    user.emailVerificationHash || null,
    toSqlDate(user.emailVerificationExpiresAt)
  ]));

  await insertRows(connection, "bookings", `id, user_id, property_id, action, viewing_date, message,
      personal_full_name, personal_email, personal_phone, personal_id_number,
      occupation, employer, monthly_income, current_address, move_in_date,
      household_size, personal_notes, financing_method, deposit_ready,
      pre_approved, emergency_name, emergency_phone, emergency_relationship,
      status, created_at, viewing_details`, (data.bookings || []).map((booking) => [
    booking.id,
    booking.userId,
    booking.propertyId,
    booking.action,
    booking.viewingDate || "",
    booking.message || "",
    booking.personalDetails?.fullName || "",
    booking.personalDetails?.email || "",
    booking.personalDetails?.phone || "",
    booking.personalDetails?.idNumber || "",
    booking.personalDetails?.occupation || "",
    booking.personalDetails?.employer || "",
    booking.personalDetails?.monthlyIncome || "",
    booking.personalDetails?.currentAddress || "",
    booking.personalDetails?.moveInDate || "",
    booking.personalDetails?.householdSize || "",
    booking.personalDetails?.notes || "",
    booking.financing?.method || "",
    booking.financing?.depositReady ?? false,
    booking.financing?.preApproved ?? false,
    booking.emergencyContact?.name || "",
    booking.emergencyContact?.phone || "",
    booking.emergencyContact?.relationship || "",
    booking.status || "Pending agent review",
    toSqlDate(booking.createdAt),
    JSON.stringify(booking.viewing || {})
  ]));

  await insertRows(connection, "inquiries", `id, name, email, phone, message, property_id, status, created_at`, (data.inquiries || []).map((inquiry) => [
    inquiry.id,
    inquiry.name,
    inquiry.email,
    inquiry.phone || "",
    inquiry.message,
    inquiry.propertyId || null,
    inquiry.status || "New",
    toSqlDate(inquiry.createdAt)
  ]));

  await insertRows(connection, "owner_posts", `id, user_id, listing_goal, property_type, title, location,
      expected_price, bedrooms, bathrooms, owner_notes, contact_preference,
      status, created_at, review_note, reviewed_at`, (data.ownerPosts || []).map((post) => [
    post.id,
    post.userId,
    post.listingGoal,
    post.propertyType,
    post.title,
    post.location,
    post.expectedPrice,
    post.bedrooms || "",
    post.bathrooms || "",
    post.ownerNotes || "",
    post.contactPreference || "phone",
    post.status || "New owner request",
    toSqlDate(post.createdAt),
    post.reviewNote || "",
    toSqlDate(post.reviewedAt)
  ]));

  return data;
}

export const updateStore = (updater) => transaction(async (connection) => {
  const current = await readStore(connection);
  const next = (await updater(current, connection)) || current;
  return writeStore(next, connection);
});

export const readProperties = async (connection = pool) => {
  const { rows } = await connection.query(`
    SELECT p.*, c.owner_post_id, c.state, c.description, c.amenities, c.photos, c.revision
    FROM properties p LEFT JOIN property_catalog c ON c.property_id = p.id ORDER BY p.id ASC
  `);
  return rows.map(mapProperty);
};

async function writeListing(connection, propertyId, listing, uploads, current) {
  const values = [
    listing.title, listing.location || "", listing.city || "", listing.province || "", listing.type, listing.status,
    listing.price, listing.beds ?? 0, listing.baths ?? 0, listing.size || "", listing.area || "",
    listing.image || "", Boolean(listing.featured)
  ];

  await connection.query(current ? `
    UPDATE properties SET title=$1, location=$2, city=$3, province=$4, type=$5, status=$6,
      price=$7, beds=$8, baths=$9, size=$10, area=$11, image=$12, featured=$13 WHERE id=$14
  ` : `
    INSERT INTO properties (title, location, city, province, type, status, price, beds, baths, size, area, image, featured, id)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
  `, [...values, propertyId]);

  await connection.query(`
    INSERT INTO property_catalog (property_id, owner_post_id, state, description, amenities, photos, revision)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (property_id) DO UPDATE SET state = EXCLUDED.state, description = EXCLUDED.description,
      amenities = EXCLUDED.amenities, photos = EXCLUDED.photos, revision = EXCLUDED.revision
  `, [propertyId, listing.ownerPostId, listing.state, listing.description,
    JSON.stringify(listing.amenities), JSON.stringify(listing.photos), listing.revision]);

  const removed = photoIds(current?.photos || []).filter((photoId) => !photoIds(listing.photos).includes(photoId));
  if (removed.length) {
    await connection.query("DELETE FROM property_photos WHERE property_id = $1 AND id = ANY($2::varchar[])", [propertyId, removed]);
  }
  for (const photo of uploads) {
    await connection.query("INSERT INTO property_photos (id, property_id, mime, content) VALUES ($1, $2, $3, $4)",
      [photo.id, propertyId, photo.mime, photo.content]);
  }
}

export const saveListing = (id, input) => transaction(async (connection) => {
  const properties = await readProperties(connection);
  const current = properties.find((property) => property.id === id);
  if (id && !current) throw new RequestError(404, "Listing not found.");
  if (!id && input?.ownerPostId && properties.some((property) => property.ownerPostId === input.ownerPostId)) {
    throw new RequestError(409, "This owner submission already has a listing.");
  }

  const { rows: ownerPosts } = !id && Number.isSafeInteger(input?.ownerPostId) && input.ownerPostId > 0
    ? await connection.query("SELECT id, status FROM owner_posts WHERE id = $1", [input.ownerPostId])
    : { rows: [] };
  const { listing, uploads } = prepareListing(input, current, ownerPosts.map((post) => ({ ...post, id: Number(post.id) })));
  const propertyId = id || randomInt(1_000_000, 2 ** 48 - 1);
  await writeListing(connection, propertyId, listing, uploads, current);

  return { ...listing, id: propertyId };
});

export const importDemoData = (snapshot) => transaction(async (connection) => {
  const current = await readStore(connection);
  const { rows: [catalog] } = await connection.query("SELECT COUNT(*) AS count FROM property_catalog");
  if (Object.values(current).some((records) => records.length) || Number(catalog.count)) {
    throw new RequestError(409, "Use a fresh PostgreSQL database. This database already has accounts, requests, or listing changes.");
  }

  const baseListings = await readProperties(connection);
  for (const property of snapshot.properties || []) {
    const listing = listingDefaults(property);
    const uploads = photoIds(listing.photos).map((id) => {
      const photo = snapshot.photos?.[id];
      if (!photo || photo.propertyId !== property.id || !["image/jpeg", "image/png", "image/webp"].includes(photo.mime)) {
        throw new RequestError(400, "The demo file is missing a listing photo or contains an invalid photo.");
      }
      return { id, mime: photo.mime, content: Buffer.from(photo.content, "base64") };
    });

    const existing = baseListings.find((item) => item.id === property.id);
    await writeListing(connection, property.id, listing, uploads, existing);
  }

  await writeStore(snapshot, connection);
});

export const readListingPhoto = async (id, includePrivate = false) => {
  const { rows: [photo] } = await pool.query(`
    SELECT m.mime, m.content FROM property_photos m
    JOIN property_catalog c ON c.property_id = m.property_id
    WHERE m.id = $1 AND ($2 OR c.state IN ('published', 'sold', 'let'))
  `, [id, includePrivate]);
  return photo;
};

export const readAgents = async () => {
  const { rows } = await pool.query("SELECT * FROM agents ORDER BY id ASC");
  return rows.map(mapAgent);
};

export const testConnection = () => pool.query("SELECT 1");
