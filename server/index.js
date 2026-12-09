import "dotenv/config";
import crypto from "crypto";
import express from "express";
import cors from "cors";
import path from "path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "url";
import { maxListingPhotos, maxPhotoBytes, publicListing, RequestError } from "./listings.js";
import { adminBookingChange, clientViewingChange, requestedViewing } from "./viewings.js";
import { sendBookingEmail } from "./bookingEmail.js";
import { adminInvitationUrl, sendAdminInvitationEmail } from "./adminInvitationEmail.js";
import { emailConfigured, emailLink, mailpitInboxUrl, mailpitMode, sendEmail } from "./email.js";
import { codeHash, codePattern, isPrivateAuthSecret, matchesCode } from "./setupCodes.js";
import { sessionTokens } from "./sessionTokens.js";
import { listingMetadata, robots, sitemap } from "./searchMetadata.js";
import { clientVerification, markEmailVerified } from "./clientVerification.js";
import { rateLimit } from "./rateLimits.js";
import { inquiryStatuses, ownerSubmissionStatuses } from "../shared/propertyWorkflow.js";

const demo = process.argv.includes("--demo");
const ownerSetup = process.argv.includes("--owner-setup");
const production = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
const { initialize, readAgents, readProperties, readStore, updateStore, saveListing, readListingPhoto,
  readSiteSettings, writeSiteSettings, readAdminInvitation, issuePasswordReset, issueClientVerification } = demo
  ? await import("./data/demoStore.js")
  : await import("./data/store.js");

const app = express();
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.RENDER === "true" ? 1 : 0));
if (Number.isSafeInteger(proxyHops) && proxyHops > 0) app.set("trust proxy", proxyHops);

const quarterHour = 15 * 60 * 1000;
const signinLimit = rateLimit({ max: 25, windowMs: quarterHour, message: "Too many sign-in attempts. Try again later." });
const accountEmailLimit = rateLimit({ max: 15, windowMs: quarterHour, message: "Too many account requests. Try again later." });
const enquiryLimit = rateLimit({ max: 10, windowMs: quarterHour, message: "Too many enquiries. Try again later." });
const PORT = ownerSetup ? process.env.OWNER_SETUP_PORT || 5050 : process.env.PORT || 5000;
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
const hasPrivateAuthSecret = isPrivateAuthSecret(process.env.AUTH_SECRET);
const adminInviteLifetime = 48 * 60 * 60 * 1000;
const resetLifetime = 30 * 60 * 1000;
const resetCooldown = 2 * 60 * 1000;
const accountRoles = ["client", "admin", "owner"];

if (production && !hasPrivateAuthSecret) {
  console.error("Set a private AUTH_SECRET to start NestWise in production.");
  process.exit(1);
}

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

function requestText(value, label, length, required = false) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if ((value != null && typeof value !== "string") || (required && !cleaned) || cleaned.length > length) {
    throw new RequestError(400, `Enter ${label.toLowerCase()} using up to ${length} characters.`);
  }
  return cleaned;
}

function requestEmail(value) {
  const email = normalize(requestText(value, "Email address", 190, true));
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(email)) {
    throw new RequestError(400, "Enter a valid email address.");
  }
  return email;
}

function staffPassword(value) {
  if (typeof value !== "string" || value.trim().length < 12 || value.length > 128) {
    throw new RequestError(400, "Use a password between 12 and 128 characters.");
  }
  return hashPassword(value);
}

const hashPassword = (password, salt = crypto.randomBytes(16).toString("hex")) => {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, storedHash = "") => {
  if (typeof password !== "string") return false;
  const [salt, originalHash] = storedHash.split(":");

  if (!salt || !originalHash) return false;

  const comparisonHash = hashPassword(password, salt).split(":")[1];
  return crypto.timingSafeEqual(Buffer.from(originalHash), Buffer.from(comparisonHash));
};

const { signToken, verifyToken } = sessionTokens(AUTH_SECRET);

function clearPasswordReset(user) {
  user.passwordResetHash = null;
  user.passwordResetExpiresAt = null;
}

function replacePassword(user, password) {
  if ((user.role || "client") === "client") {
    if (typeof password !== "string" || password.length < 6 || password.length > 128) {
      throw new RequestError(400, "Use a password between 6 and 128 characters.");
    }
    user.passwordHash = hashPassword(password);
  } else {
    user.passwordHash = staffPassword(password);
  }
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  clearPasswordReset(user);
}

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

const withoutAccount = (store, accountId) => ({
  ...store,
  users: store.users.filter((user) => user.id !== accountId),
  bookings: store.bookings.filter((booking) => booking.userId !== accountId),
  ownerPosts: (store.ownerPosts || []).filter((post) => post.userId !== accountId)
});

const getUserFromRequest = async (req) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const session = verifyToken(token);

  if (!session) return null;

  const data = await readStore();
  return data.users.find((user) => user.id === session.userId && !user.disabled && !user.emailVerificationRequired
    && (user.sessionVersion ?? 0) === (session.sessionVersion ?? 0));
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

const ensureDemoAdminUser = async () => {
  await updateStore((data) => {
    const adminEmail = normalize(ADMIN_EMAIL);
    const adminExists = data.users.some((user) => user.role === "admin" || normalize(user.email) === adminEmail);

    if (!adminExists) {
      data.users.push({
        id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
        name: "NestWise Admin",
        email: adminEmail,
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
  if (demo) await ensureDemoAdminUser();
} catch (error) {
  console.error(`NestWise could not start its data store (${error.code || error.name}). Check the database settings and schema permissions.`);
  process.exit(1);
}

const requireRole = (role, message) => asyncRoute(async (req, res, next) => {
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Please sign in to continue." });
  }

  if (user.role !== role) {
    return res.status(403).json({ message });
  }

  req.user = user;
  return next();
});
const requireAdmin = requireRole("admin", "Admin access required.");
const requireOwner = requireRole("owner", "Website owner access required.");

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "NestWise Properties API", ...(mailpitMode && { emailMode: "mailpit" }) });
});

app.post("/api/auth/signup", accountEmailLimit, asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { name, email, phone, password, preferences } = req.body || {};
  const cleanName = requestText(name, "Your name", 120, true);
  const cleanEmail = requestEmail(email);
  const cleanPhone = requestText(phone, "Your phone number", 40);

  if (typeof password !== "string" || password.length < 6 || password.length > 128) {
    return res.status(400).json({
      message: "Use a password between 6 and 128 characters."
    });
  }

  const verification = clientVerification(demo);
  const user = {
    id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash: hashPassword(password),
    role: "client",
    emailVerificationRequired: true,
    emailVerificationHash: verification.hash,
    emailVerificationExpiresAt: verification.expiresAt.toISOString(),
    preferences: normalizePreferences(preferences || {}),
    createdAt: new Date().toISOString()
  };
  await updateStore((store) => {
    if (store.users.some((account) => normalize(account.email) === cleanEmail)) {
      throw new RequestError(409, "An account with this email already exists.");
    }
    store.users.push(user);
    return store;
  });

  const delivery = await verification.send(user.email);
  return res.status(201).json({
    message: delivery === "sent" || delivery === "mailpit"
      ? "Open the verification link sent to your email to finish signing up."
      : "Your account is waiting for verification. Request a new link if the email does not arrive.",
    ...(mailpitMode && { inboxUrl: mailpitInboxUrl })
  });
}));

app.post("/api/auth/email-verification/request", accountEmailLimit, asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const email = requestEmail(req.body?.email);
  const { hash, expiresAt, cooldownBoundary, send } = clientVerification(demo);
  const recipient = await issueClientVerification({ email, hash, expiresAt, cooldownBoundary });
  res.status(202).json({
    message: "If the account is waiting for verification, a link will arrive shortly.",
    ...(mailpitMode && { inboxUrl: mailpitInboxUrl })
  });
  if (recipient && await send(recipient) === "failed") console.warn("A NestWise verification email could not be delivered.");
}));

app.post("/api/auth/email-verification/confirm", accountEmailLimit, asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { code, password } = req.body || {};
  const invalid = "This verification link is invalid or has expired. Request a new link.";
  if (typeof code !== "string" || !codePattern.test(code)) throw new RequestError(400, invalid);
  const hash = codeHash(code);
  let user;
  await updateStore((store) => {
    user = store.users.find((account) => account.role === "client" && !account.disabled
      && account.emailVerificationRequired && account.emailVerificationHash === hash);
    if (!user || !(Date.parse(user.emailVerificationExpiresAt) > Date.now())) throw new RequestError(400, invalid);
    if (!verifyPassword(password, user.passwordHash)) throw new RequestError(401, "The signup password is incorrect.");
    markEmailVerified(user);
    clearPasswordReset(user);
  });
  res.json({ token: signToken(user), user: publicUser(user) });
}));

function signInRoute(requiredRole, roleError) {
  return asyncRoute(async (req, res) => {
    const { email, password } = req.body || {};
    const data = await readStore();
    const user = data.users.find((item) => normalize(item.email) === normalize(email));

    if (!user || user.disabled || typeof password !== "string" || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if ((user.role || "client") !== requiredRole) {
      return roleError
        ? res.status(403).json({ message: roleError })
        : res.status(401).json({ message: "Invalid email or password." });
    }

    if (user.emailVerificationRequired) {
      return res.status(403).json({ message: "Verify your email before signing in. You can request a new verification link below." });
    }

    return res.json({
      message: "Signed in successfully.",
      token: signToken(user),
      user: publicUser(user)
    });
  });
}

app.post("/api/auth/signin", signinLimit, signInRoute("client"));
app.post("/api/admin/signin", signinLimit, signInRoute("admin", "Sign in with an admin account to continue."));
app.post("/api/owner/signin", signinLimit, signInRoute("owner", "Sign in with a website owner account to continue."));

app.post("/api/owner/signup", asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (production && !ownerSetup) {
    throw new RequestError(403, "The website owner must register through the private setup server.");
  }
  if (ownerSetup && (req.hostname !== "127.0.0.1" ||
    (req.get("origin") && req.get("origin") !== `http://127.0.0.1:${PORT}`))) {
    throw new RequestError(403, "Open the local owner setup address printed in your terminal.");
  }
  if (!demo && !hasPrivateAuthSecret) {
    throw new RequestError(503, "Owner registration is unavailable. Set a private AUTH_SECRET and restart the backend.");
  }
  const { name, email, password } = req.body || {};
  const cleanName = requestText(name, "Your name", 120, true);
  const cleanEmail = requestEmail(email);
  let owner;
  await updateStore((store) => {
    if (store.users.some((account) => account.role === "owner")) {
      throw new RequestError(409, "The website owner account already exists. Sign in to continue.");
    }
    if (store.users.some((account) => normalize(account.email) === cleanEmail)) {
      throw new RequestError(409, "Use an unused email address for the website owner account.");
    }
    owner = {
      id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
      name: cleanName,
      email: cleanEmail,
      passwordHash: staffPassword(password),
      role: "owner",
      createdAt: new Date().toISOString()
    };
    store.users.push(owner);
  });
  res.status(201).json({ user: publicUser(owner) });
}));

app.post("/api/auth/password-reset/request", accountEmailLimit, asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { email, area = "client" } = req.body || {};
  const address = requestEmail(email);
  if (!accountRoles.includes(area)) throw new RequestError(400, "Choose a valid account type.");
  const link = emailLink("/reset-password");
  if (!emailConfigured(demo) || !link) {
    throw new RequestError(503, "Password reset email is unavailable. Contact NestWise for help.");
  }

  const code = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const recipient = await issuePasswordReset({
    email: address,
    area,
    hash: codeHash(code),
    expiresAt: new Date(now + resetLifetime),
    cooldownBoundary: new Date(now + resetLifetime - resetCooldown)
  });

  res.status(202).json({ message: "If the email matches an account, a password reset link will arrive shortly." });
  if (!recipient) return;

  link.searchParams.set("area", area);
  link.hash = new URLSearchParams({ code }).toString();
  const delivery = await sendEmail({
    to: recipient,
    subject: "Reset your NestWise password",
    text: `Use this link to reset your NestWise password: ${link.href}\n\nThe link expires in 30 minutes and can be used once. If you didn't request it, you can ignore this message.`,
    demo,
    privateLink: true
  });
  if (delivery === "failed") console.warn("A NestWise password reset email could not be delivered.");
}));

app.post("/api/auth/password-reset/confirm", accountEmailLimit, asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { code, password } = req.body || {};
  const invalid = "This reset link is invalid or has expired. Request a new link.";
  if (typeof code !== "string" || !codePattern.test(code)) throw new RequestError(400, invalid);
  const hash = codeHash(code);
  await updateStore((store) => {
    const user = store.users.find((account) => !account.disabled && account.passwordResetHash === hash);
    if (!user || !(Date.parse(user.passwordResetExpiresAt) > Date.now())) throw new RequestError(400, invalid);
    replacePassword(user, password);
    if (user.emailVerificationRequired) markEmailVerified(user);
  });
  res.json({ message: "Password reset. Sign in with your new password." });
}));

function clearAdminInvitation(user) {
  user.adminInviteHash = null;
  user.adminInviteExpiresAt = null;
}

const invalidAdminInvitation = "The email address or setup code is incorrect, or the invitation has expired or been used. Check your invitation or ask the website owner for a new code.";

app.post("/api/admin/invitation-link", asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { code } = req.body || {};
  if (typeof code !== "string" || !codePattern.test(code)) throw new RequestError(403, invalidAdminInvitation);
  const invitation = await readAdminInvitation(codeHash(code));
  if (!invitation || !(new Date(invitation.expiresAt).getTime() > Date.now())) {
    throw new RequestError(403, invalidAdminInvitation);
  }
  res.json({ email: invitation.email });
}));

app.post("/api/admin/signup", asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { name, email, password, code } = req.body || {};
  if (typeof code !== "string" || !codePattern.test(code)) throw new RequestError(403, invalidAdminInvitation);
  const cleanEmail = requestEmail(email);
  const cleanName = requestText(name, "Your name", 120, true);
  let user;
  await updateStore((store) => {
    user = store.users.find((account) => account.role === "admin" && normalize(account.email) === cleanEmail);
    if (!user || user.disabled || user.passwordHash || !(Date.parse(user.adminInviteExpiresAt) > Date.now())
      || !matchesCode(code, user.adminInviteHash)) {
      throw new RequestError(403, invalidAdminInvitation);
    }
    user.name = cleanName;
    user.passwordHash = staffPassword(password);
    clearAdminInvitation(user);
  });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

const adminSummary = (user) => ({
  id: user.id, name: user.name, email: user.email, disabled: user.disabled ?? false,
  pending: !user.passwordHash, inviteExpiresAt: user.adminInviteExpiresAt || null
});

app.get("/api/owner/dashboard", requireOwner, asyncRoute(async (_req, res) => {
  const [{ users }, settings] = await Promise.all([readStore(), readSiteSettings()]);
  res.json({
    admins: users.filter((user) => user.role === "admin").map(adminSummary), settings,
    ...(mailpitMode && { inboxUrl: mailpitInboxUrl })
  });
}));

app.post("/api/owner/admin-invitations", requireOwner, asyncRoute(async (req, res) => {
  const { name, email, sendEmail } = req.body || {};
  const cleanName = requestText(name, "A name", 120, true);
  const cleanEmail = requestEmail(email);
  const code = crypto.randomBytes(32).toString("hex");
  const url = adminInvitationUrl();
  const settings = sendEmail === true && url ? await readSiteSettings() : null;
  let user;
  await updateStore((store) => {
    user = store.users.find((account) => normalize(account.email) === cleanEmail);
    if (user && (user.role !== "admin" || user.passwordHash)) {
      throw new RequestError(409, "An account with this email already exists.");
    }
    if (user?.disabled) throw new RequestError(409, "Enable this account before creating a new invitation.");
    if (!user) {
      user = {
        id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
        email: cleanEmail,
        passwordHash: "",
        role: "admin",
        createdAt: new Date().toISOString()
      };
      store.users.push(user);
    }
    user.name = cleanName;
    user.adminInviteHash = codeHash(code);
    user.adminInviteExpiresAt = new Date(Date.now() + adminInviteLifetime).toISOString();
  });
  const delivery = sendEmail === true
    ? await sendAdminInvitationEmail({ admin: user, url, code, siteName: settings?.siteName, demo })
    : undefined;
  res.set("Cache-Control", "no-store");
  res.status(201).json({
    admin: adminSummary(user), code, url, delivery,
    ...(delivery === "mailpit" && { inboxUrl: mailpitInboxUrl })
  });
}));

app.post("/api/owner/admins", requireOwner, asyncRoute(async (req, res) => {
  const { name, email, password } = req.body || {};
  const user = {
    id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
    name: requestText(name, "A name", 120, true),
    email: requestEmail(email),
    passwordHash: staffPassword(password),
    role: "admin",
    createdAt: new Date().toISOString()
  };
  await updateStore((store) => {
    if (store.users.some((account) => normalize(account.email) === user.email)) {
      throw new RequestError(409, "An account with this email already exists.");
    }
    store.users.push(user);
  });
  res.status(201).json({ admin: adminSummary(user) });
}));

app.patch("/api/owner/admins/:id", requireOwner, asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const { name, email, password, disabled } = req.body || {};
  const cleanName = name === undefined ? undefined : requestText(name, "A name", 120, true);
  const cleanEmail = email === undefined ? undefined : requestEmail(email);
  const passwordHash = password === undefined ? undefined : staffPassword(password);
  if (disabled !== undefined && typeof disabled !== "boolean") {
    throw new RequestError(400, "Choose whether the account can sign in.");
  }

  let user;
  await updateStore((store) => {
    user = store.users.find((account) => account.id === id && account.role === "admin");
    if (!user) throw new RequestError(404, "Admin account not found.");
    if (cleanEmail && store.users.some((account) => account.id !== id && normalize(account.email) === cleanEmail)) {
      throw new RequestError(409, "An account with this email already exists.");
    }

    if (passwordHash || (cleanEmail && cleanEmail !== user.email) || (disabled && !user.disabled)) {
      user.sessionVersion = (user.sessionVersion ?? 0) + 1;
      clearAdminInvitation(user);
      clearPasswordReset(user);
    }
    user.name = cleanName ?? user.name;
    user.email = cleanEmail ?? user.email;
    user.passwordHash = passwordHash ?? user.passwordHash;
    user.disabled = disabled ?? user.disabled;
  });
  res.json({ admin: adminSummary(user) });
}));

app.delete("/api/owner/admins/:id", requireOwner, asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  await updateStore((store) => {
    if (!store.users.some((user) => user.id === id && user.role === "admin")) {
      throw new RequestError(404, "Admin account not found.");
    }
    return withoutAccount(store, id);
  });
  res.json({ message: "Admin account removed." });
}));

app.get("/api/site-settings", asyncRoute(async (_req, res) => {
  res.json({ settings: await readSiteSettings() });
}));

app.put("/api/owner/site-settings", requireOwner, asyncRoute(async (req, res) => {
  const { siteName, contactEmail, contactPhone, officeAddress, privacyEmail, retentionNotice } = req.body || {};
  const email = requestText(contactEmail, "A public email address", 190);
  const privacy = requestText(privacyEmail, "A privacy contact email", 190);
  const settings = {
    siteName: requestText(siteName, "A site name", 60, true),
    contactEmail: email ? requestEmail(email) : "",
    contactPhone: requestText(contactPhone, "A phone number", 40),
    officeAddress: requestText(officeAddress, "An office address", 200),
    ...(privacyEmail !== undefined && { privacyEmail: privacy ? requestEmail(privacy) : "" }),
    ...(retentionNotice !== undefined && { retentionNotice: requestText(retentionNotice, "Retention periods", 1200) })
  };
  await writeSiteSettings(settings);
  res.json({ settings: await readSiteSettings() });
}));

app.get("/api/admin/dashboard", requireAdmin, asyncRoute(async (_req, res) => {
  const data = await readStore();
  const properties = await readProperties();
  const clientUsers = data.users.filter((user) => user.role === "client");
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
  res.json({
    listings,
    ownerPosts: (data.ownerPosts || []).filter((post) => post.status !== "Declined" && !ownerListing(post, listings))
  });
}));

app.patch("/api/admin/owner-posts/:id", requireAdmin, asyncRoute(async (req, res) => {
  const { status, reviewNote } = req.body || {};
  if (!ownerSubmissionStatuses.includes(status)) throw new RequestError(400, "Choose a valid submission status.");
  const note = reviewNote === undefined ? undefined : requestText(reviewNote, "Owner feedback", 2000);
  let post;

  await updateStore(async (data, connection) => {
    post = (data.ownerPosts || []).find((entry) => entry.id === Number(req.params.id));
    if (!post) throw new RequestError(404, "Owner submission not found.");
    if (status === "Declined" && ownerListing(post, await readProperties(connection))) {
      throw new RequestError(409, "Update the linked listing from the listing manager.");
    }
    post.status = status;
    if (note !== undefined) post.reviewNote = note;
    post.reviewedAt = new Date().toISOString();
  });
  res.json({ post });
}));

app.patch("/api/admin/inquiries/:id", requireAdmin, asyncRoute(async (req, res) => {
  const { status } = req.body || {};
  if (!inquiryStatuses.includes(status)) throw new RequestError(400, "Choose a valid enquiry status.");
  let inquiry;

  await updateStore((data) => {
    inquiry = data.inquiries.find((entry) => entry.id === Number(req.params.id));
    if (!inquiry) throw new RequestError(404, "Enquiry not found.");
    inquiry.status = status;
  });
  res.json({ inquiry });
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

  if (!client || client.role !== "client") {
    return res.status(404).json({ message: "Client not found." });
  }

  await updateStore((store) => withoutAccount(store, clientId));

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
  const { currentPassword, newPassword } = req.body || {};
  let user;
  await updateStore((data) => {
    user = data.users.find((item) => item.id === req.user.id);
    if (!user) throw new RequestError(404, "Account not found.");
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw new RequestError(401, "Current password is incorrect.");
    }
    replacePassword(user, newPassword);
  });

  return res.json({ message: "Password changed successfully.", token: signToken(user), user: publicUser(user) });
}));

app.delete("/api/auth/account", requireAuth, asyncRoute(async (req, res) => {
  if (req.user.role !== "client") {
    return res.status(403).json({ message: "This account cannot be deleted here." });
  }

  await updateStore((store) => withoutAccount(store, req.user.id));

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
  } = req.body || {};

  if (!["sell", "rent-out"].includes(listingGoal) || !["House", "Apartment", "Townhouse"].includes(propertyType)) {
    throw new RequestError(400, "Choose a listing goal and property type.");
  }
  const price = typeof expectedPrice === "number" || typeof expectedPrice === "string" ? String(expectedPrice).trim() : "";
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(price) || Number(price) <= 0) {
    throw new RequestError(400, "Enter a positive asking price in rand with up to two decimal places.");
  }
  const [beds, baths] = [bedrooms, bathrooms].map((count) => String(count ?? "").trim());
  if ([beds, baths].some((count) => !/^\d{0,4}$/.test(count))) {
    throw new RequestError(400, "Enter whole numbers for bedrooms and bathrooms.");
  }
  if (contactPreference && !["phone", "email", "both"].includes(contactPreference)) {
    throw new RequestError(400, "Choose how an agent should contact you.");
  }

  const post = {
    id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
    userId: req.user.id,
    listingGoal,
    propertyType,
    title: requestText(title, "A property title", 180, true),
    location: requestText(location, "A location", 180, true),
    expectedPrice: price,
    bedrooms: beds,
    bathrooms: baths,
    ownerNotes: requestText(ownerNotes, "Property notes", 4000),
    contactPreference: contactPreference || "phone",
    status: ownerSubmissionStatuses[0],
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
    financing = {}
  } = req.body;
  if (!["buy", "rent", "viewing"].includes(action)) {
    return res.status(400).json({ message: "Please choose buy, rent, or viewing." });
  }

  const application = action === "viewing" ? {} : personalDetails;
  const booking = {
    id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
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
      moveInDate: application.moveInDate || "",
      householdSize: application.householdSize || "",
      notes: application.notes || ""
    },
    financing: action === "viewing" ? {} : {
      method: financing.method || "",
      depositReady: Boolean(financing.depositReady),
      preApproved: Boolean(financing.preApproved)
    },
    emergencyContact: {},
    status: "Pending agent review",
    createdAt: new Date().toISOString()
  };

  await updateStore(async (data, connection) => {
    const properties = await readProperties(connection);
    const property = properties.find((item) => item.id === booking.propertyId && item.state === "published");
    if (!property) {
      throw new RequestError(404, "Property not found.");
    }
    if ((action === "buy" && property.status !== "For Sale") || (action === "rent" && property.status !== "For Rent")) {
      throw new RequestError(400, "Choose a request that matches this property's listing type.");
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

app.post("/api/inquiries", enquiryLimit, asyncRoute(async (req, res) => {
  const { name, email, phone, message, propertyId } = req.body || {};
  const listingId = propertyId ? Number(propertyId) : null;
  if (listingId !== null && (!Number.isSafeInteger(listingId) || listingId <= 0)) {
    throw new RequestError(400, "Choose a valid property.");
  }

  const inquiry = {
    id: crypto.randomInt(1_000_000, 2 ** 48 - 1),
    name: requestText(name, "Your name", 120, true),
    email: requestEmail(email),
    phone: requestText(phone, "Your phone number", 40),
    message: requestText(message, "A message", 4000, true),
    propertyId: listingId,
    status: inquiryStatuses[0],
    createdAt: new Date().toISOString()
  };

  await updateStore(async (data, connection) => {
    if (listingId !== null && !(await readProperties(connection)).some((property) => property.id === listingId && publicListing(property))) {
      throw new RequestError(404, "Property not found.");
    }
    data.inquiries.push(inquiry);
    return data;
  });

  return res.status(201).json({
    message: "Thank you. A NestWise agent will contact you soon.",
    inquiry
  });
}));

const clientDist = path.resolve(__dirname, "../dist");
const indexPage = path.join(clientDist, "index.html");

app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send(robots(emailLink("/"), demo || mailpitMode || ownerSetup));
});

app.get("/sitemap.xml", asyncRoute(async (_req, res) => {
  const origin = emailLink("/");
  if (!origin) return res.status(503).type("text/plain").send("Configure the public website URL to generate a sitemap.");
  res.type("application/xml").send(sitemap(origin, await readProperties()));
}));

app.use(express.static(clientDist));

app.get("/properties/:id(\\d+)", asyncRoute(async (req, res) => {
  const listing = (await readProperties()).find(({ id }) => id === Number(req.params.id));
  if (!listing || !publicListing(listing)) return res.status(404).sendFile(indexPage);

  const [html, settings] = await Promise.all([readFile(indexPage, "utf8"), readSiteSettings()]);
  return res.type("html").send(listingMetadata(html, listing, settings.siteName, emailLink("/")));
}));

app.get("*", (req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ message: "API route not found" });
  }

  return res.sendFile(indexPage);
});

app.use((error, _req, res, _next) => {
  if (error instanceof RequestError) return res.status(error.status).json({ message: error.message });
  if (error.type === "entity.too.large") return res.status(413).json({ message: "The upload is too large." });
  if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid request data." });
  console.error(`NestWise request failed (${error.code || error.name}).`);
  res.status(500).json({ message: "Server error. Please try again." });
});

const server = app.listen(PORT, demo || mailpitMode || ownerSetup ? "127.0.0.1" : undefined, () => {
  console.log(`NestWise API running on http://localhost:${PORT}${demo ? " (local demo)" : ""}`);
  if (ownerSetup) console.log(`Register the website owner at http://127.0.0.1:${PORT}/owner/signup.`);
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
