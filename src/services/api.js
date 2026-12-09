const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export function listingPhotoUrl(path) {
  return path.startsWith("/api/listing-photos/") ? `${API_BASE}${path.slice(4)}` : path;
}

function withListingPhotos(property) {
  return {
    ...property,
    image: listingPhotoUrl(property.image || "") || "/images/house.png",
    photos: (property.photos || []).map(listingPhotoUrl)
  };
}

const request = async (path, options) => {
  const response = await fetch(`${API_BASE}${path}`, options);
  const data = await response.json().catch(() => {
    throw new Error("NestWise could not load this information. Please try again.");
  });

  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong.");
    error.status = response.status;
    throw error;
  }

  return data;
};

const authHeaders = () => {
  const token = localStorage.getItem("nestwise:token");

  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const getProperties = (filters = {}, signal) => {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });

  const query = params.toString();
  return request(`/properties${query ? `?${query}` : ""}`, { signal })
    .then((data) => ({ ...data, properties: data.properties.map(withListingPhotos) }));
};

export const getProperty = (id, signal) =>
  request(`/properties/${encodeURIComponent(id)}`, { signal }).then(withListingPhotos);

export const getAbout = () => request("/about");

export const createInquiry = (payload) =>
  request("/inquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

const signUpEndpoints = { admin: "/admin/signup", owner: "/owner/signup" };

export const signUp = (payload, { area } = {}) =>
  request(signUpEndpoints[area] || "/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

export const verifyAdminInvitation = (code, signal) =>
  request("/admin/invitation-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
    signal
  });

const signInEndpoints = { admin: "/admin/signin", owner: "/owner/signin" };

export const signIn = (payload, { area } = {}) =>
  request(signInEndpoints[area] || "/auth/signin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

export const getSiteSettings = (signal) => request("/site-settings", { signal });
export const requestEmailVerification = (email) =>
  request("/auth/email-verification/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });

export const confirmEmailVerification = (payload) =>
  request("/auth/email-verification/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

export const requestPasswordReset = (payload) =>
  request("/auth/password-reset/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

export const confirmPasswordReset = (payload) =>
  request("/auth/password-reset/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

export const getOwnerDashboard = (signal) => request("/owner/dashboard", { headers: authHeaders(), signal });

export const createAdminInvitation = (payload) =>
  request("/owner/admin-invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const saveAdminAccount = (payload, id) =>
  request(id ? `/owner/admins/${encodeURIComponent(id)}` : "/owner/admins", {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const removeAdminAccount = (id) =>
  request(`/owner/admins/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders()
  });

export const saveSiteSettings = (settings) =>
  request("/owner/site-settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(settings)
  });

export const getMe = (signal) =>
  request("/auth/me", {
    headers: authHeaders(),
    signal
  });

export const updateProfile = (payload) =>
  request("/auth/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const changePassword = (payload) =>
  request("/auth/password", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const deleteAccount = () =>
  request("/auth/account", {
    method: "DELETE",
    headers: authHeaders()
  });

export const createBooking = (payload) =>
  request("/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const getBookings = () =>
  request("/bookings", {
    headers: authHeaders()
  });

export const getOwnerPosts = (signal) =>
  request("/owner-posts", {
    headers: authHeaders(),
    signal
  });

export const createOwnerPost = (payload) =>
  request("/owner-posts", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });

export const getAdminDashboard = () =>
  request("/admin/dashboard", {
    headers: authHeaders()
  });

export const updateAdminOwnerPost = (id, change) =>
  request(`/admin/owner-posts/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(change)
  }).then(({ post }) => post);

export const updateAdminInquiry = (id, change) =>
  request(`/admin/inquiries/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(change)
  }).then(({ inquiry }) => inquiry);

export const updateBookingStatus = (id, change) =>
  request(`/admin/bookings/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(change)
  });

export const replyToViewing = (id, change) =>
  request(`/bookings/${id}/viewing`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(change)
  });

export const retryBookingEmail = (id) =>
  request(`/admin/bookings/${id}/email`, { method: "POST", headers: authHeaders() });

export const getAdminListings = (signal) =>
  request("/admin/listings", { headers: authHeaders(), signal });

export const saveAdminListing = (id, listing) =>
  request(id ? `/admin/listings/${id}` : "/admin/listings", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(listing)
  });

export async function getAdminListingPhoto(path, signal) {
  const photoId = path.split("/").pop();
  const response = await fetch(`${API_BASE}/admin/listing-photos/${encodeURIComponent(photoId)}`, {
    headers: authHeaders(), signal
  });
  if (!response.ok) throw new Error("Could not load the listing photo.");
  return response.blob();
}

export const deleteAdminClient = (id) =>
  request(`/admin/clients/${id}`, {
    method: "DELETE",
    headers: authHeaders()
  });
