import { randomUUID } from "node:crypto";

export const maxListingPhotos = 8;
export const maxPhotoBytes = 2 * 1024 * 1024;
const types = ["House", "Townhouse", "Apartment"];
const markets = ["For Sale", "For Rent"];
const states = ["draft", "published", "sold", "let", "archived"];
const photoPrefix = "/api/listing-photos/";

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function listingDefaults(property) {
  return {
    state: "published", description: "", amenities: [], ownerPostId: null, revision: 0,
    ...property,
    photos: property.photos?.length ? property.photos : property.image ? [property.image] : []
  };
}

export function publicListing(property) {
  return property.state === "published" || property.state === "sold" || property.state === "let";
}

function text(value, limit, label) {
  if (value == null) return "";
  if (typeof value !== "string" || value.trim().length > limit) {
    throw new RequestError(400, `${label} must be ${limit} characters or fewer.`);
  }
  return value.trim();
}

function quantity(value, label, limit = 9999) {
  const allowed = typeof value === "number" || typeof value === "string";
  const number = Number(value);
  if (!allowed || !Number.isSafeInteger(number) || number < 0 || number > limit) {
    throw new RequestError(400, `Enter a valid ${label.toLowerCase()}.`);
  }
  return number;
}

function readPhoto(data) {
  if (typeof data !== "string" || data.length > 4 * Math.ceil(maxPhotoBytes / 3)) {
    throw new RequestError(400, "Each photo must be 2 MB or less.");
  }
  const content = Buffer.from(data, "base64");
  if (content.length > maxPhotoBytes || content.toString("base64") !== data) {
    throw new RequestError(400, "Invalid photo upload.");
  }

  let mime;
  if (content.length >= 24 && content.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) mime = "image/png";
  if (content.length >= 10 && content.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) mime = "image/jpeg";
  if (content.length >= 20 && content.toString("ascii", 0, 4) === "RIFF"
    && content.toString("ascii", 8, 12) === "WEBP") mime = "image/webp";
  if (!mime) throw new RequestError(400, "Upload JPEG, PNG, or WebP photos.");
  return { id: randomUUID(), mime, content };
}

export function prepareListing(input, current, ownerPosts) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new RequestError(400, "Provide listing details.");
  }

  if (current && input.revision !== current.revision) {
    throw new RequestError(409, "This listing was updated. Reopen it before saving.");
  }

  const { state, status, type } = input;
  if (!states.includes(state) || !markets.includes(status) || !types.includes(type)
    || (state === "sold" && status !== "For Sale") || (state === "let" && status !== "For Rent")) {
    throw new RequestError(400, "Choose a valid market, property type, and listing status.");
  }

  const ownerPostId = current ? current.ownerPostId : input.ownerPostId ?? null;
  if (!current && ownerPostId !== null && !ownerPosts.some((post) => post.id === ownerPostId && post.status !== "Declined")) {
    throw new RequestError(404, "The owner submission is no longer available.");
  }

  const title = text(input.title, 180, "Title");
  const location = text(input.location, 180, "Location");
  const price = quantity(input.price, "Price", 9_999_999_999);
  if (!title) throw new RequestError(400, "Enter a listing title.");
  if (state === "published" && (!location || !price)) {
    throw new RequestError(400, "Add a location and price before publishing.");
  }

  if (!Array.isArray(input.amenities) || input.amenities.length > 24) {
    throw new RequestError(400, "Add up to 24 amenities.");
  }
  if (!Array.isArray(input.photos) || input.photos.length > maxListingPhotos) {
    throw new RequestError(400, `Add up to ${maxListingPhotos} photos.`);
  }

  const uploads = [];
  const photos = input.photos.map((photo) => {
    if (photo?.url && current?.photos.includes(photo.url)) return photo.url;
    if (photo?.data) {
      const upload = readPhoto(photo.data);
      uploads.push(upload);
      return photoPrefix + upload.id;
    }
    throw new RequestError(400, "One of the selected photos is unavailable.");
  });

  if (new Set(photos).size !== photos.length) throw new RequestError(400, "Remove duplicate photos.");
  if (state === "published" && !photos.length) throw new RequestError(400, "Add a photo before publishing.");

  return {
    uploads,
    listing: {
      title, location, price, type, status, state, ownerPostId, photos,
      description: text(input.description, 5000, "Description"),
      amenities: [...new Set(input.amenities.map((value) => text(value, 65, "Amenity")).filter(Boolean))],
      city: text(input.city, 120, "City"),
      province: text(input.province, 120, "Province"),
      beds: quantity(input.beds, "Bedroom count"),
      baths: quantity(input.baths, "Bathroom count"),
      size: text(input.size, 60, "Size"),
      area: text(input.area, 60, "Area"),
      image: photos[0] || "",
      featured: input.featured === true,
      revision: (current?.revision ?? 0) + 1
    }
  };
}

export function photoIds(photos) {
  return photos.filter((photo) => photo.startsWith(photoPrefix)).map((photo) => photo.slice(photoPrefix.length));
}
