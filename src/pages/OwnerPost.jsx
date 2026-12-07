import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import SectionHeader from "../components/SectionHeader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createOwnerPost } from "../services/api.js";

function OwnerPost({ goal }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    listingGoal: goal,
    propertyType: "House",
    title: "",
    location: "",
    expectedPrice: "",
    bedrooms: "",
    bathrooms: "",
    ownerNotes: "",
    contactPreference: "phone"
  });

  if (!isAuthenticated) {
    return <Navigate to="/signin" state={{ next: goal === "rent-out" ? "/post/rent" : "/post/sell" }} replace />;
  }

  const isRent = goal === "rent-out";

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await createOwnerPost(form);
      navigate("/submissions", { state: { submitted: true }, replace: true });
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section container page-section">
      <SectionHeader
        eyebrow={isRent ? "Rent Out Property" : "Sell Property"}
        title={isRent ? "Submit a rental property" : "Submit a property for sale"}
        text="Share your property details with a NestWise agent for review."
      />

      {error && <p className="alert alert-error" role="alert">{error}</p>}

      <form className="request-form" onSubmit={handleSubmit}>
        <div className="detail-panel settings-form">
          <h2>Property Details</h2>
          <label>
            <span>Property Type</span>
            <select name="propertyType" value={form.propertyType} onChange={handleChange}>
              <option value="House">House</option>
              <option value="Apartment">Apartment</option>
              <option value="Townhouse">Townhouse</option>
            </select>
          </label>
          <label>
            <span>Title</span>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              maxLength={180}
              placeholder="Modern family house"
              required
            />
          </label>
          <label>
            <span>Location</span>
            <input
              name="location"
              value={form.location}
              onChange={handleChange}
              maxLength={180}
              placeholder="Suburb, city or province"
              required
            />
          </label>
          <label>
            <span>{isRent ? "Expected monthly rent (R)" : "Expected selling price (R)"}</span>
            <input
              name="expectedPrice"
              type="number"
              min="0.01"
              max="9999999999.99"
              step="0.01"
              value={form.expectedPrice}
              onChange={handleChange}
              required
            />
          </label>
        </div>

        <div className="detail-panel settings-form">
          <h2>More Information</h2>
          <label>
            <span>Bedrooms</span>
            <input name="bedrooms" type="number" min="0" max="9999" step="1" value={form.bedrooms} onChange={handleChange} />
          </label>
          <label>
            <span>Bathrooms</span>
            <input name="bathrooms" type="number" min="0" max="9999" step="1" value={form.bathrooms} onChange={handleChange} />
          </label>
          <label>
            <span>Contact Preference</span>
            <select
              name="contactPreference"
              value={form.contactPreference}
              onChange={handleChange}
            >
              <option value="phone">Phone</option>
              <option value="email">Email</option>
              <option value="both">Both</option>
            </select>
          </label>
          <label>
            <span>Notes</span>
            <textarea
              name="ownerNotes"
              value={form.ownerNotes}
              onChange={handleChange}
              maxLength={4000}
              placeholder="Tell NestWise about the condition, availability, and special features."
            />
          </label>
        </div>

        <div className="request-actions">
          <Link className="button button-ghost" to="/submissions">
            Cancel
          </Link>
          <button className="button button-secondary" type="submit" disabled={submitting}>
            {submitting ? "Submitting…" : "Submit property"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default OwnerPost;
