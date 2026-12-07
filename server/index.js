import "dotenv/config";
import crypto from "crypto";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { maxListingPhotos, maxPhotoBytes, publicListing, RequestError } from "./listings.js";
import { adminBookingChange, clientViewingChange, requestedViewing } from "./viewings.js";
import { sendBookingEmail } from "./bookingEmail.js";

const demo = process.argv.includes("--demo");
const { initialize, readAgents, readProperties, readStore, updateStore, saveListing, readListingPhoto } = demo
  ? await import("./data/demoStore.js")
  : await import("./data/store.js");

const app = express();
const PORT = process.env.PORT || 5000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
const json = express.json();
const listingJson = express.json({ limit: maxListingPhotos * 4 * Math.ceil(maxPhotoBytes / 3) + 64 * 1024 });
app.use((req, res, next) => {
  if (/^\/api\/admin\/listings(?:\/\d+)?\/?$/i.test(req.path)) return next();
  return json(req, res, next);
});

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const AUTH_SECRET = process.env.AUTH_SECRET || "nestwise-dev-secret-change-me";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@nestwise.co.za";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

const toMoney = (value) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0
  }).format(value);

const publicProperty = ({ ownerPostId, revision, ...property }) => ({
  ...property,
  formattedPrice: toMoney(property.price)
});

function ownerListing(post, properties) {
  const listing = properties.find((property) => property.ownerPostId === post.id);
  return listing ? { id: listing.id, state: listing.state } : null;
}

const normalize = (value = "") => String(value).trim().toLowerCase();

const hashPassword = (password, salt = crypto.randomBytes(16).toString("hex")) => {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash = "") => {
  const [salt, originalHash] = storedHash.split(":");

  if (!salt || !originalHash) return false;

  const comparisonHash = hashPassword(password, salt).split(":")[1];
  return crypto.timingSafeEqual(Buffer.from(originalHash), Buffer.from(comparisonHash));
};

const signToken = (user) => {
  const payload = Buffer.from(
    JSON.stringify({ userId: user.id, role: user.role, issuedAt: Date.now() })
  ).toString("base64url");
  const signature = crypto.createHmac("sha256", AUTH_SECRET).update(payload).digest("base64url");

  return `${payload}.${signature}`;
};

const verifyToken = (token = "") => {
  const [payload, signature] = token.split(".");

  if (!payload || !signature) return null;

  const expectedSignature = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");

  if (signature !== expectedSignature) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
};

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role || "client",
  lastSeenAt: user.lastSeenAt || user.createdAt,
  createdAt: user.createdAt,
  preferences: user.preferences || {
    emailUpdates: true,
    smsUpdates: false,
    preferredMarket: "buy",
    preferredProvince: ""
  }
});

const normalizePreferences = (preferences = {}, defaults = {}) => ({
  emailUpdates: preferences.emailUpdates ?? defaults.emailUpdates ?? true,
  smsUpdates: preferences.smsUpdates ?? defaults.smsUpdates ?? false,
  preferredMarket: preferences.preferredMarket || defaults.preferredMarket || "buy",
  preferredProvince: preferences.preferredProvince || defaults.preferredProvince || ""
});

const getUserFromRequest = async (req) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const session = verifyToken(token);

  if (!session) return null;

  const data = await readStore();
  return data.users.find((user) => user.id === session.userId);
};

const requireAuth = asyncRoute(async (req, res, next) => {
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Please sign in to continue." });
  }

  req.user = user;
  await updateStore((data) => {
    const storedUser = data.users.find((item) => item.id === user.id);

    if (storedUser) {
      storedUser.lastSeenAt = new Date().toISOString();
    }

    return data;
  });
  return next();
});

const ensureAdminUser = async () => {
  await updateStore((data) => {
    const adminExists = data.users.some((user) => normalize(user.email) === normalize(ADMIN_EMAIL));

    if (!adminExists) {
      data.users.push({
        id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
        name: "NestWise Admin",
        email: normalize(ADMIN_EMAIL),
        phone: "",
        passwordHash: hashPassword(ADMIN_PASSWORD),
        role: "admin",
        createdAt: new Date().toISOString()
      });
    }

    return data;
  });
};

try {
  await initialize();
  await ensureAdminUser();
} catch (error) {
  console.error(`NestWise could not start its data store (${error.code || error.name}). Check the database settings and schema permissions.`);
  process.exit(1);
}

const requireAdmin = asyncRoute(async (req, res, next) => {
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Please sign in to continue." });
  }

  if (user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required." });
  }

  req.user = user;
  return next();
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "NestWise Properties API" });
});

app.post("/api/auth/signup", asyncRoute(async (req, res) => {
  const { name, email, phone, password, preferences } = req.body;
  const cleanEmail = normalize(email);
  const data = await readStore();

  if (!name || !cleanEmail || !password) {
    return res.status(400).json({
      message: "Please provide your name, email, and password."
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters."
    });
  }

  const exists = data.users.some((user) => normalize(user.email) === cleanEmail);

  if (exists) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const user = {
    id: Date.now(),
    name,
    email: cleanEmail,
    phone: phone || "",
    passwordHash: hashPassword(password),
    role: "client",
    preferences: normalizePreferences(preferences),
    createdAt: new Date().toISOString()
  };
  const token = signToken(user);

  await updateStore((store) => {
    store.users.push(user);
    return store;
  });

  return res.status(201).json({
    message: "Account created successfully.",
    token,
    user: publicUser(user)
  });
}));

app.post("/api/auth/signin", asyncRoute(async (req, res) => {
  const { email, password } = req.body;
  const data = await readStore();
  const user = data.users.find((item) => normalize(item.email) === normalize(email));

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const token = signToken(user);

  return res.json({
    message: "Signed in successfully.",
    token,
    user: publicUser(user)
  });
}));

app.get("/api/admin/dashboard", requireAdmin, asyncRoute(async (_req, res) => {
  const data = await readStore();
  const properties = await readProperties();
  const clientUsers = data.users.filter((user) => user.role !== "admin");
  const enrichedBookings = data.bookings.map((booking) => ({
    ...booking,
    client: publicUser(data.users.find((user) => user.id === booking.userId)),
    property: properties.find((property) => property.id === booking.propertyId)
  }));
  const enrichedInquiries = data.inquiries.map((inquiry) => ({
    ...inquiry,
    property: properties.find((property) => property.id === Number(inquiry.propertyId))
  }));
  const enrichedOwnerPosts = (data.ownerPosts || []).map((post) => ({
    ...post,
    listing: ownerListing(post, properties),
    client: publicUser(data.users.find((user) => user.id === post.userId))
  }));

  return res.json({
    stats: {
      clients: clientUsers.length,
      bookings: data.bookings.length,
      renters: data.bookings.filter((booking) => booking.action === "rent").length,
      buyers: data.bookings.filter((booking) => booking.action === "buy").length,
      pending: data.bookings.filter((booking) => booking.status === "Pending agent review").length,
      properties: properties.filter((property) => property.state === "published").length,
      inquiries: data.inquiries.length,
      ownerPosts: (data.ownerPosts || []).length
    },
    bookings: enrichedBookings,
    clients: clientUsers.map(publicUser),
    renters: enrichedBookings.filter((booking) => booking.action === "rent"),
    buyers: enrichedBookings.filter((booking) => booking.action === "buy"),
    inquiries: enrichedInquiries,
    ownerPosts: enrichedOwnerPosts
  });
}));

app.get("/api/admin/listings", requireAdmin, asyncRoute(async (_req, res) => {
  const [listings, data] = await Promise.all([readProperties(), readStore()]);
  res.json({ listings, ownerPosts: (data.ownerPosts || []).filter((post) => !ownerListing(post, listings)) });
}));

app.post("/api/admin/listings", requireAdmin, listingJson, asyncRoute(async (req, res) => {
  const listing = await saveListing(null, req.body);
  res.status(201).json({ listing });
}));

app.put("/api/admin/listings/:id(\\d+)", requireAdmin, listingJson, asyncRoute(async (req, res) => {
  const listing = await saveListing(Number(req.params.id), req.body);
  res.json({ listing });
}));

function servePhoto(includePrivate) {
  return asyncRoute(async (req, res) => {
    const id = req.params.id;
    const photo = /^[a-f0-9-]{36}$/.test(id) ? await readListingPhoto(id, includePrivate) : null;
    if (!photo) return res.status(404).json({ message: "Photo not found." });
    res.set("Cache-Control", "private, no-cache");
    res.set("X-Content-Type-Options", "nosniff");
    return res.type(photo.mime).send(photo.content);
  });
}

app.get("/api/listing-photos/:id", servePhoto(false));
app.get("/api/admin/listing-photos/:id", requireAdmin, servePhoto(true));

async function updateBooking(id, change, userId) {
  let changed;
  let booking;
  let client;
  await updateStore((data) => {
    booking = data.bookings.find((entry) => entry.id === id && (!userId || entry.userId === userId));
    if (!booking) throw new RequestError(404, "Booking not found.");
    changed = change(booking);
    if (changed) booking.viewing.emailAttemptedAt = new Date().toISOString();
    client = data.users.find((user) => user.id === booking.userId);
  });
  if (!changed) return booking;

  const property = (await readProperties()).find((entry) => entry.id === booking.propertyId);
  const email = await sendBookingEmail({ booking, client, property, demo });
  await updateStore((data) => {
    const current = data.bookings.find((entry) => entry.id === booking.id);
    if (current && current.viewing?.revision === booking.viewing.revision && current.viewing.email === "pending") {
      current.viewing.email = email;
    }
  });
  return { ...booking, viewing: { ...booking.viewing, email } };
}

app.patch("/api/admin/bookings/:id", requireAdmin, asyncRoute(async (req, res) => {
  const booking = await updateBooking(Number(req.params.id), (current) => adminBookingChange(current, req.body));
  res.json({ message: "Booking status updated.", booking });
}));

app.post("/api/admin/bookings/:id/email", requireAdmin, asyncRoute(async (req, res) => {
  const booking = await updateBooking(Number(req.params.id), (current) => {
    const viewing = current.viewing || {};
    const interrupted = viewing.email === "pending" && Date.now() - Date.parse(viewing.emailAttemptedAt) > 30_000;
    if (!["failed", "unconfigured"].includes(viewing.email) && !interrupted) {
      throw new RequestError(409, "There is no email to retry for this request.");
    }
    viewing.email = "pending";
    return true;
  });
  res.json({ booking });
}));

app.patch("/api/bookings/:id/viewing", requireAuth, asyncRoute(async (req, res) => {
  const booking = await updateBooking(Number(req.params.id), (current) => clientViewingChange(current, req.body), req.user.id);
  res.json({ booking });
}));

app.delete("/api/admin/clients/:id", requireAdmin, asyncRoute(async (req, res) => {
  const clientId = Number(req.params.id);
  const data = await readStore();
  const client = data.users.find((user) => user.id === clientId);

  if (!client || client.role === "admin") {
    return res.status(404).json({ message: "Client not found." });
  }

  await updateStore((store) => ({
    ...store,
    users: store.users.filter((user) => user.id !== clientId),
    bookings: store.bookings.filter((booking) => booking.userId !== clientId),
    ownerPosts: (store.ownerPosts || []).filter((post) => post.userId !== clientId)
  }));

  return res.json({
    message: "Client account and requests deleted."
  });
}));

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.patch("/api/auth/profile", requireAuth, asyncRoute(async (req, res) => {
  const { name, phone, preferences } = req.body;
  let user;
  await updateStore((data) => {
    user = data.users.find((item) => item.id === req.user.id);
    if (!user) throw new RequestError(404, "Account not found.");
    if (name) user.name = name;
    user.phone = phone || "";
    user.preferences = { ...(user.preferences || {}), ...(preferences || {}) };
  });

  return res.json({
    message: "Settings updated.",
    user: publicUser(user)
  });
}));

app.patch("/api/auth/password", requireAuth, asyncRoute(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: "New password must be at least 6 characters." });
  }

  await updateStore((data) => {
    const user = data.users.find((item) => item.id === req.user.id);
    if (!user) throw new RequestError(404, "Account not found.");
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw new RequestError(401, "Current password is incorrect.");
    }
    user.passwordHash = hashPassword(newPassword);
  });

  return res.json({ message: "Password changed successfully." });
}));

app.delete("/api/auth/account", requireAuth, asyncRoute(async (req, res) => {
  if (req.user.role === "admin") {
    return res.status(403).json({ message: "Admin accounts cannot be deleted here." });
  }

  await updateStore((data) => ({
    ...data,
    users: data.users.filter((user) => user.id !== req.user.id),
    bookings: data.bookings.filter((booking) => booking.userId !== req.user.id),
    ownerPosts: (data.ownerPosts || []).filter((post) => post.userId !== req.user.id)
  }));

  return res.json({ message: "Your account and booking requests have been deleted." });
}));

app.get("/api/properties", asyncRoute(async (req, res) => {
  const properties = await readProperties();
  const location = normalize(req.query.location);
  const type = normalize(req.query.type);
  const minPrice = Number(req.query.minPrice) || 0;
  const maxPrice = Number(req.query.maxPrice) || 0;
  const minBeds = Number(req.query.minBeds) || 0;
  const minBaths = Number(req.query.minBaths) || 0;
  const status = normalize(req.query.status);
  const exactType = ["house", "townhouse", "apartment"].includes(type);

  const results = properties.filter((property) => {
    if (property.state !== "published") return false;
    const matchesLocation =
      !location ||
      normalize(property.location).includes(location) ||
      normalize(property.city).includes(location) ||
      normalize(property.province).includes(location);
    const propertyType = normalize(property.type);
    const matchesType = exactType ? propertyType === type : propertyType.includes(type);
    const matchesPrice = property.price >= minPrice && (!maxPrice || property.price <= maxPrice);
    const matchesStatus = !status || normalize(property.status) === status;

    return matchesLocation && matchesType && matchesPrice && matchesStatus
      && property.beds >= minBeds && property.baths >= minBaths;
  });

  const sortBy = {
    featured: (a, b) => Number(b.featured) - Number(a.featured),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "beds-desc": (a, b) => b.beds - a.beds
  };
  if (Object.hasOwn(sortBy, req.query.sort)) results.sort(sortBy[req.query.sort]);

  res.json({
    count: results.length,
    properties: results.map(publicProperty)
  });
}));

app.get("/api/bookings", requireAuth, asyncRoute(async (req, res) => {
  const data = await readStore();
  const properties = await readProperties();
  const userBookings = data.bookings
    .filter((booking) => booking.userId === req.user.id)
    .map((booking) => {
      const property = properties.find((entry) => entry.id === booking.propertyId);
      return {
        ...booking,
        property: property && (publicListing(property) ? publicProperty(property) : { id: property.id, title: property.title })
      };
    });

  return res.json({ count: userBookings.length, bookings: userBookings });
}));

app.get("/api/owner-posts", requireAuth, asyncRoute(async (req, res) => {
  const [data, properties] = await Promise.all([readStore(), readProperties()]);
  const posts = (data.ownerPosts || []).filter((post) => post.userId === req.user.id)
    .map((post) => ({ ...post, listing: ownerListing(post, properties) }));

  return res.json({ count: posts.length, posts });
}));

app.post("/api/owner-posts", requireAuth, asyncRoute(async (req, res) => {
  const {
    listingGoal,
    propertyType,
    title,
    location,
    expectedPrice,
    bedrooms,
    bathrooms,
    ownerNotes,
    contactPreference
  } = req.body;

  if (!listingGoal || !propertyType || !title || !location || !expectedPrice) {
    return res.status(400).json({
      message: "Please provide listing goal, property type, title, location, and expected price."
    });
  }

  const post = {
    id: Date.now(),
    userId: req.user.id,
    listingGoal,
    propertyType,
    title,
    location,
    expectedPrice,
    bedrooms: bedrooms || "",
    bathrooms: bathrooms || "",
    ownerNotes: ownerNotes || "",
    contactPreference: contactPreference || "phone",
    status: "New owner request",
    createdAt: new Date().toISOString()
  };

  await updateStore((data) => {
    data.ownerPosts = data.ownerPosts || [];
    data.ownerPosts.push(post);
    return data;
  });

  return res.status(201).json({
    message: "Your property post has been sent to NestWise.",
    post
  });
}));

app.post("/api/bookings", requireAuth, asyncRoute(async (req, res) => {
  const {
    propertyId,
    action,
    viewingDate,
    preferredTime,
    message,
    personalDetails = {},
    financing = {},
    emergencyContact = {}
  } = req.body;
  if (!["buy", "rent", "viewing"].includes(action)) {
    return res.status(400).json({ message: "Please choose buy, rent, or viewing." });
  }

  const application = action === "viewing" ? {} : personalDetails;
  const booking = {
    id: Date.now(),
    userId: req.user.id,
    propertyId: Number(propertyId),
    action,
    viewingDate: viewingDate || "",
    viewing: action === "viewing" ? { preferredTime: requestedViewing(viewingDate, preferredTime), revision: 0 } : {},
    message: message || "",
    personalDetails: {
      fullName: personalDetails.fullName || req.user.name,
      email: normalize(personalDetails.email || req.user.email),
      phone: personalDetails.phone || req.user.phone || "",
      idNumber: application.idNumber || "",
      occupation: application.occupation || "",
      employer: application.employer || "",
      monthlyIncome: application.monthlyIncome || "",
      currentAddress: application.currentAddress || "",
      moveInDate: application.moveInDate || "",
      householdSize: application.householdSize || "",
      notes: application.notes || ""
    },
    financing: action === "viewing" ? {} : {
      method: financing.method || "",
      depositReady: Boolean(financing.depositReady),
      preApproved: Boolean(financing.preApproved)
    },
    emergencyContact: action === "viewing" ? {} : {
      name: emergencyContact.name || "",
      phone: emergencyContact.phone || "",
      relationship: emergencyContact.relationship || ""
    },
    status: "Pending agent review",
    createdAt: new Date().toISOString()
  };

  await updateStore(async (data, connection) => {
    const properties = await readProperties(connection);
    if (!properties.some((item) => item.id === booking.propertyId && item.state === "published")) {
      throw new RequestError(404, "Property not found.");
    }
    if (!data.users.some((user) => user.id === req.user.id)) {
      throw new RequestError(401, "Please sign in to continue.");
    }
    data.bookings.push(booking);
    return data;
  });

  return res.status(201).json({
    message: `Your ${action} request has been sent to NestWise.`,
    booking
  });
}));

app.get("/api/properties/:id", asyncRoute(async (req, res) => {
  const properties = await readProperties();
  const property = properties.find((item) => item.id === Number(req.params.id));

  if (!property || !publicListing(property)) {
    return res.status(404).json({ message: "Property not found" });
  }

  return res.json(publicProperty(property));
}));

app.get("/api/about", asyncRoute(async (_req, res) => {
  const agents = await readAgents();

  res.json({
    stats: [
      { label: "Happy Homeowners", value: "500+" },
      { label: "Years of Industry Experience", value: "10+" },
      { label: "Customer Satisfaction", value: "100%" }
    ],
    values: ["Integrity", "Excellence", "Innovation", "Customer-Centric"],
    agents
  });
}));

app.post("/api/inquiries", asyncRoute(async (req, res) => {
  const { name, email, phone, message, propertyId } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({
      message: "Please provide your name, email, and message."
    });
  }

  const inquiry = {
    id: Date.now(),
    name,
    email: normalize(email),
    phone: phone || "",
    message,
    propertyId: propertyId || null,
    status: "New",
    createdAt: new Date().toISOString()
  };

  await updateStore((data) => {
    data.inquiries.push(inquiry);
    return data;
  });

  return res.status(201).json({
    message: "Thank you. A NestWise agent will contact you soon.",
    inquiry
  });
}));

const clientDist = path.resolve(__dirname, "../dist");
app.use(express.static(clientDist));

app.get("*", (req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ message: "API route not found" });
  }

  return res.sendFile(path.join(clientDist, "index.html"));
});

app.use((error, _req, res, _next) => {
  if (error instanceof RequestError) return res.status(error.status).json({ message: error.message });
  if (error.type === "entity.too.large") return res.status(413).json({ message: "The upload is too large." });
  if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid request data." });
  console.error(`NestWise request failed (${error.code || error.name}).`);
  res.status(500).json({ message: "Server error. Please try again." });
});

const server = app.listen(PORT, demo ? "127.0.0.1" : undefined, () => {
  console.log(`NestWise API running on http://localhost:${PORT}${demo ? " (local demo)" : ""}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. The backend is probably already running, or another app is using that port.`
    );
    console.error(`Close the old backend terminal or run: netstat -ano | findstr :${PORT}`);
    process.exit(1);
  }

  throw error;
});
