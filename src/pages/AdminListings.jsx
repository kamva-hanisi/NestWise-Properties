import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import AdminHeader from "../components/AdminHeader.jsx";
import Icon from "../components/Icon.jsx";
import { propertyTypes } from "../components/SearchForm.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getAdminListingPhoto, getAdminListings, saveAdminListing } from "../services/api.js";

const listingStates = {
  draft: "Draft",
  published: "Published",
  sold: "Sold",
  let: "Let",
  archived: "Archived"
};

const emptyListing = {
  title: "", location: "", city: "", province: "", type: "House", status: "For Sale",
  price: "", beds: 0, baths: 0, size: "", area: "", state: "draft", description: "",
  amenities: [], photos: [], featured: false, ownerPostId: null
};
const photoLimit = 8;
const photoBytes = 2 * 1024 * 1024;

function photoData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read one of the photos."));
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(file);
  });
}

function PhotoPreview({ photo, number }) {
  const [src, setSrc] = useState(photo.url && !photo.url.startsWith("/api/") ? photo.url : "");
  useEffect(() => {
    if (photo.url && !photo.url.startsWith("/api/")) return;
    const controller = new AbortController();
    let objectUrl;
    const show = (blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
    };
    if (photo.file) show(photo.file);
    else getAdminListingPhoto(photo.url, controller.signal).then(show).catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo]);

  return src ? <img src={src} alt={`Listing photo ${number}`} /> : <div className="photo-placeholder" aria-hidden="true">Photo {number}</div>;
}

function listingFromPost(post) {
  return {
    ...emptyListing,
    title: post.title,
    location: post.location,
    type: propertyTypes.includes(post.propertyType) ? post.propertyType : "House",
    status: post.listingGoal === "rent-out" ? "For Rent" : "For Sale",
    price: Math.round(Number(post.expectedPrice)) || "",
    beds: Number(post.bedrooms) || 0,
    baths: Number(post.bathrooms) || 0,
    ownerPostId: post.id
  };
}

function ListingEditor({ listing, onSave, onCancel }) {
  const nextPhotoKey = useRef(0);
  const [form, setForm] = useState({
    ...listing, amenities: listing.amenities.join("\n"),
    photos: listing.photos.map((url) => ({ url, key: url }))
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function change(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  function addPhotos(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    setError("");
    if (files.length + form.photos.length > photoLimit) {
      setError(`Add up to ${photoLimit} photos.`);
      return;
    }
    if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > photoBytes || !file.size)) {
      setError("Choose JPEG, PNG, or WebP files up to 2 MB each.");
      return;
    }
    const photos = files.map((file) => ({ file, key: `new-photo-${nextPhotoKey.current++}` }));
    setForm((current) => ({ ...current, photos: [...current.photos, ...photos] }));
  }

  function changePhoto(photo, cover) {
    setForm((current) => {
      const others = current.photos.filter((item) => item !== photo);
      return { ...current, photos: cover ? [photo, ...others] : others };
    });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const photos = await Promise.all(form.photos.map(async ({ url, file }) => url ? { url } : { data: await photoData(file) }));
      const data = await saveAdminListing(listing.id, {
        ...form,
        amenities: form.amenities.split("\n").map((item) => item.trim()).filter(Boolean),
        photos
      });
      onSave(data.listing);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSaving(false);
    }
  }

  const fields = [
    ["title", "Listing title", 180, true], ["location", "Neighbourhood or address", 180, form.state === "published"],
    ["city", "City", 120], ["province", "Province or region", 120], ["size", "Building size", 60], ["area", "Land or floor area", 60]
  ];

  return (
    <form className="detail-panel listing-editor" onSubmit={submit}>
      <div className="editor-heading">
        <h2>{listing.id ? "Edit listing" : listing.ownerPostId ? "Create listing from owner submission" : "Create listing"}</h2>
        <button className="button button-ghost" type="button" disabled={saving} onClick={onCancel}>Close</button>
      </div>
      <fieldset disabled={saving} className="listing-editor-fields">
        {fields.map(([name, label, maxLength, required]) => (
          <label key={name}><span>{label}</span><input name={name} value={form[name]} onChange={change} maxLength={maxLength} required={required} /></label>
        ))}
        <label><span>Market</span><select name="status" value={form.status} onChange={change}>
          <option>For Sale</option><option>For Rent</option>
        </select></label>
        <label><span>Property type</span><select name="type" value={form.type} onChange={change}>
          {propertyTypes.map((type) => <option key={type}>{type}</option>)}
        </select></label>
        <label><span>{form.status === "For Rent" ? "Monthly rent (R)" : "Asking price (R)"}</span>
          <input name="price" type="number" min={form.state === "published" ? "1" : "0"} max="9999999999" step="1"
            value={form.price} onChange={change} required={form.state === "published"} />
        </label>
        {["beds", "baths"].map((name) => (
          <label key={name}><span>{name === "beds" ? "Bedrooms" : "Bathrooms"}</span>
            <input name={name} type="number" min="0" max="9999" step="1" value={form[name]} onChange={change} required />
          </label>
        ))}
        <label><span>Listing status</span><select name="state" value={form.state} onChange={change}>
          {Object.entries(listingStates).map(([value, label]) => (
            <option key={value} value={value} disabled={(value === "sold" && form.status !== "For Sale") || (value === "let" && form.status !== "For Rent")}>{label}</option>
          ))}
        </select></label>
        <label className="full"><span>Description</span><textarea name="description" value={form.description} onChange={change} maxLength={5000} /></label>
        <label className="full"><span>Amenities (one per line)</span>
          <textarea name="amenities" value={form.amenities} onChange={change} placeholder={"Secure parking\nGarden\nPet friendly"} maxLength={1600} />
        </label>
        <label className="setting-check full"><input type="checkbox" name="featured" checked={form.featured} onChange={change} /><span>Feature on home page</span></label>

        <div className="full">
          <label><span>Listing photos</span><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={addPhotos} /></label>
          <p className="field-hint">Up to {photoLimit} JPEG, PNG, or WebP photos, 2 MB each. Choose which photo appears first.</p>
          {form.photos.length > 0 && <ul className="editor-photos">
            {form.photos.map((photo, index) => (
              <li key={photo.key}>
                <PhotoPreview photo={photo} number={index + 1} />
                <div>
                  {index === 0 ? <span>Cover photo</span> : <button className="text-button" type="button" onClick={() => changePhoto(photo, true)}>Make cover</button>}
                  <button className="text-button" type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => changePhoto(photo, false)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>}
        </div>

        {error && <p className="alert alert-error full" role="alert">{error}</p>}
        <div className="full"><button className="button button-secondary" type="submit">{saving ? "Saving…" : "Save listing"}</button></div>
      </fieldset>
    </form>
  );
}

export default function AdminListings() {
  const { user, isAuthenticated, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [listing, setListing] = useState(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isAdmin = isAuthenticated && user.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    getAdminListings(controller.signal).then(setData).catch((apiError) => {
      if (!controller.signal.aborted) setError(apiError.message);
    });
    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    if (!data || !params.has("owner")) return;
    const post = data.ownerPosts.find((entry) => entry.id === Number(params.get("owner")));
    if (post) setListing(listingFromPost(post));
    else setError("This owner submission already has a listing or is no longer available.");
    setParams({}, { replace: true });
  }, [data, params, setParams]);

  if (!isAdmin) return <Navigate to="/admin" replace />;
  const listings = data?.listings.filter((item) => !filter || item.state === filter) || [];

  function saved(item) {
    setData((current) => ({
      listings: [...current.listings.filter((entry) => entry.id !== item.id), item],
      ownerPosts: current.ownerPosts.filter((post) => post.id !== item.ownerPostId)
    }));
    setListing(null);
    setError("");
    setNotice(`${item.title} saved as ${listingStates[item.state].toLowerCase()}.`);
    window.scrollTo(0, 0);
  }

  function edit(item) {
    setNotice("");
    setListing(item);
    window.scrollTo(0, 0);
  }

  return (
    <div className="admin-shell">
      <AdminHeader logout={logout} />
      <main className="section container page-section admin-page">
        <div className="feature-heading">
          <div className="market-heading"><h1>Manage listings</h1><p>Create and publish properties or update an existing listing.</p></div>
          {data && <button className="button button-secondary" type="button" disabled={Boolean(listing)} onClick={() => edit(emptyListing)}>New listing <Icon name="arrow" /></button>}
        </div>
        {notice && <p className="alert alert-success" role="status">{notice}</p>}
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {!data && !error && <p className="status" role="status">Loading listings…</p>}
        {listing && <ListingEditor key={listing.id || listing.ownerPostId || "new"} listing={listing} onSave={saved} onCancel={() => setListing(null)} />}
        {data && !listing && (
          <>
            {data.ownerPosts.length > 0 && <section className="detail-panel listing-queue">
              <h2>Owner submissions</h2>
              <div className="listing-admin-list">{data.ownerPosts.map((post) => (
                <article key={post.id}>
                  <div><strong>{post.title}</strong><span>{post.location}</span></div>
                  <button type="button" className="button button-ghost" onClick={() => edit(listingFromPost(post))}>Create listing</button>
                </article>
              ))}</div>
            </section>}
            <section className="detail-panel listing-queue">
              <div className="editor-heading">
                <h2>Listings</h2>
                <label><span>Show status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>
                  <option value="">All statuses</option>
                  {Object.entries(listingStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
              </div>
              <div className="listing-admin-list">
                {!listings.length && <p className="status">No listings with this status.</p>}
                {listings.map((item) => (
                  <article key={item.id}>
                    <div><strong>{item.title}</strong><span>{item.location || "Location pending"} · {item.status}</span></div>
                    <span className="listing-badge">{listingStates[item.state]}</span>
                    <div className="listing-admin-actions">
                      {["published", "sold", "let"].includes(item.state) && <Link className="text-link" to={`/properties/${item.id}`}>View</Link>}
                      <button className="button button-ghost" type="button" onClick={() => edit(item)}>Edit</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
