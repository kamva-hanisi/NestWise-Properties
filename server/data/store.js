import mysql from "mysql2/promise";
import { createHash, randomInt } from "node:crypto";
import { listingDefaults, photoIds, prepareListing, RequestError } from "../listings.js";
import { ensureSchema } from "./schema.js";

const database = process.env.MYSQL_DATABASE || "nestwise_properties";
const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "",
  database,
  ssl: process.env.MYSQL_TLS === "true" ? {} : undefined,
  waitForConnections: true,
  connectionLimit: 10
});
const storeLock = createHash("sha256").update(`nestwise:${database}`).digest("hex");
export const initialize = () => ensureSchema(pool);

const toIso = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
};

const toSqlDate = (value) => {
  if (!value) return null;
  return new Date(value).toISOString().slice(0, 19).replace("T", " ");
};

const mapUser = (row) => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  phone: row.phone || "",
  passwordHash: row.password_hash,
  role: row.role,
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
  viewing: row.viewing_details ? JSON.parse(row.viewing_details) : {},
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
  amenities: row.amenities ? JSON.parse(row.amenities) : [],
  photos: row.photos ? JSON.parse(row.photos) : [],
  revision: Number(row.revision || 0)
});

const mapAgent = (row) => ({
  id: Number(row.id),
  name: row.name,
  role: row.role,
  image: row.image || ""
});

export const readStore = async (connection = pool) => {
  const [users] = await connection.query("SELECT * FROM users ORDER BY created_at ASC");
  const [bookings] = await connection.query("SELECT * FROM bookings ORDER BY created_at DESC");
  const [inquiries] = await connection.query("SELECT * FROM inquiries ORDER BY created_at DESC");
  const [ownerPosts] = await connection.query("SELECT * FROM owner_posts ORDER BY created_at DESC");

  return {
    users: users.map(mapUser),
    bookings: bookings.map(mapBooking),
    inquiries: inquiries.map(mapInquiry),
    ownerPosts: ownerPosts.map(mapOwnerPost)
  };
};

async function transaction(operation) {
  const connection = await pool.getConnection();
  let locked = false;

  try {
    const [[result]] = await connection.query("SELECT GET_LOCK(?, 10) AS acquired", [storeLock]);
    locked = result.acquired === 1;
    if (!locked) throw new RequestError(503, "The database is busy. Please try again.");
    await connection.beginTransaction();
    const resultData = await operation(connection);
    await connection.commit();
    return resultData;
  } catch (error) {
    if (locked) await connection.rollback();
    throw error;
  } finally {
    try {
      if (locked) await connection.query("SELECT RELEASE_LOCK(?)", [storeLock]);
    } finally {
      connection.release();
    }
  }
}

async function writeStore(data, connection) {
    await connection.query("DELETE FROM bookings");
    await connection.query("DELETE FROM inquiries");
    await connection.query("DELETE FROM owner_posts");
    await connection.query("DELETE FROM users");

    if (data.users?.length) {
      await connection.query(
        `INSERT INTO users (
          id, name, email, phone, password_hash, role,
          email_updates, sms_updates, preferred_market, preferred_province,
          last_seen_at, created_at
        ) VALUES ?`,
        [
          data.users.map((user) => [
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
            toSqlDate(user.createdAt)
          ])
        ]
      );
    }

    if (data.bookings?.length) {
      await connection.query(
        `INSERT INTO bookings (
          id, user_id, property_id, action, viewing_date, message,
          personal_full_name, personal_email, personal_phone, personal_id_number,
          occupation, employer, monthly_income, current_address, move_in_date,
          household_size, personal_notes, financing_method, deposit_ready,
          pre_approved, emergency_name, emergency_phone, emergency_relationship,
          status, created_at, viewing_details
        ) VALUES ?`,
        [
          data.bookings.map((booking) => [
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
          ])
        ]
      );
    }

    if (data.inquiries?.length) {
      await connection.query(
        `INSERT INTO inquiries (
          id, name, email, phone, message, property_id, status, created_at
        ) VALUES ?`,
        [
          data.inquiries.map((inquiry) => [
            inquiry.id,
            inquiry.name,
            inquiry.email,
            inquiry.phone || "",
            inquiry.message,
            inquiry.propertyId || null,
            inquiry.status || "New",
            toSqlDate(inquiry.createdAt)
          ])
        ]
      );
    }

    if (data.ownerPosts?.length) {
      await connection.query(
        `INSERT INTO owner_posts (
          id, user_id, listing_goal, property_type, title, location,
          expected_price, bedrooms, bathrooms, owner_notes, contact_preference,
          status, created_at
        ) VALUES ?`,
        [
          data.ownerPosts.map((post) => [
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
            toSqlDate(post.createdAt)
          ])
        ]
      );
    }

    return data;
}

export const updateStore = (updater) => transaction(async (connection) => {
  const current = await readStore(connection);
  const next = (await updater(current, connection)) || current;
  return writeStore(next, connection);
});

export const readProperties = async (connection = pool) => {
  const [rows] = await connection.query(`
    SELECT p.*, c.owner_post_id, c.state, c.description, c.amenities, c.photos, c.revision
    FROM properties p LEFT JOIN property_catalog c ON c.property_id = p.id ORDER BY p.id ASC
  `);
  return rows.map(mapProperty);
};

export const saveListing = (id, input) => transaction(async (connection) => {
  const properties = await readProperties(connection);
  const current = properties.find((property) => property.id === id);
  if (id && !current) throw new RequestError(404, "Listing not found.");
  if (!id && input?.ownerPostId && properties.some((property) => property.ownerPostId === input.ownerPostId)) {
    throw new RequestError(409, "This owner submission already has a listing.");
  }

  const [ownerPosts] = !id && Number.isSafeInteger(input?.ownerPostId) && input.ownerPostId > 0
    ? await connection.query("SELECT id FROM owner_posts WHERE id = ?", [input.ownerPostId])
    : [[]];
  const { listing, uploads } = prepareListing(input, current, ownerPosts.map((post) => ({ id: Number(post.id) })));
  const propertyId = id || randomInt(1_000_000, 2 ** 48 - 1);
  const values = [
    listing.title, listing.location, listing.city, listing.province, listing.type, listing.status,
    listing.price, listing.beds, listing.baths, listing.size, listing.area, listing.image, listing.featured
  ];

  await connection.query(id ? `
    UPDATE properties SET title=?, location=?, city=?, province=?, type=?, status=?,
      price=?, beds=?, baths=?, size=?, area=?, image=?, featured=? WHERE id=?
  ` : `
    INSERT INTO properties (title, location, city, province, type, status, price, beds, baths, size, area, image, featured, id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [...values, propertyId]);

  await connection.query(`
    INSERT INTO property_catalog (property_id, owner_post_id, state, description, amenities, photos, revision)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE state=VALUES(state), description=VALUES(description), amenities=VALUES(amenities),
      photos=VALUES(photos), revision=VALUES(revision)
  `, [propertyId, listing.ownerPostId, listing.state, listing.description,
    JSON.stringify(listing.amenities), JSON.stringify(listing.photos), listing.revision]);

  const removed = photoIds(current?.photos || []).filter((photoId) => !photoIds(listing.photos).includes(photoId));
  if (removed.length) {
    await connection.query("DELETE FROM property_photos WHERE property_id = ? AND id IN (?)", [propertyId, removed]);
  }
  for (const photo of uploads) {
    await connection.query("INSERT INTO property_photos (id, property_id, mime, content) VALUES (?, ?, ?, ?)",
      [photo.id, propertyId, photo.mime, photo.content]);
  }

  return { ...listing, id: propertyId };
});

export const readListingPhoto = async (id, includePrivate = false) => {
  const [[photo]] = await pool.query(`
    SELECT m.mime, m.content FROM property_photos m
    JOIN property_catalog c ON c.property_id = m.property_id
    WHERE m.id = ? AND (? OR c.state IN ('published', 'sold', 'let'))
  `, [id, includePrivate]);
  return photo;
};

export const readAgents = async () => {
  const [rows] = await pool.query("SELECT * FROM agents ORDER BY id ASC");
  return rows.map(mapAgent);
};

export const testConnection = () => pool.query("SELECT 1");
