import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import SectionHeader from "../components/SectionHeader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createBooking, getProperty } from "../services/api.js";
import { todayForViewings } from "../services/viewingDates.js";

function RequestDetails() {
  const { id } = useParams();
  return <PropertyRequest key={id} id={id} />;
}

function PropertyRequest({ id }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [property, setProperty] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    action: params.get("action") || "viewing",
    viewingDate: params.get("date") || "",
    preferredTime: "",
    message: params.get("message") || "",
    personalDetails: {
      fullName: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
      moveInDate: "",
      notes: ""
    },
    financing: {
      method: "",
      depositReady: false,
      preApproved: false
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    getProperty(id, controller.signal).then(setProperty).catch((apiError) => {
      if (!controller.signal.aborted) setError(apiError.message);
    });
    return () => controller.abort();
  }, [id]);

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace state={{ next: `/properties/${id}` }} />;
  }

  const isViewing = form.action === "viewing";

  const updateNested = (group, event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [group]: {
        ...current[group],
        [name]: type === "checkbox" ? checked : value
      }
    }));
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const { action, viewingDate, preferredTime, message, personalDetails, financing } = form;
      const { fullName, email, phone } = personalDetails;
      await createBooking({
        action, viewingDate, preferredTime, message, propertyId: Number(id),
        ...(isViewing ? { personalDetails: { fullName, email, phone } } : { personalDetails, financing })
      });
      navigate("/account");
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section container page-section request-page">
      <SectionHeader
        eyebrow="Request Details"
        title={isViewing ? "Request a property viewing" : "Send a property request"}
        text={isViewing ? "Tell us how to reach you and when you’d like to visit." : "Share your contact details and preferences so an agent can follow up."}
      />

      {error && <p className="alert alert-error">{error}</p>}

      <div className="request-summary">
        <img src={property?.image || "/images/house.png"} alt={property?.title || "Property"} />
        <div>
          <strong>{property?.title || "Selected property"}</strong>
          <span>{property?.location}</span>
          <span>{property?.formattedPrice}</span>
        </div>
      </div>

      <form className="request-form" onSubmit={handleSubmit}>
        <div className="detail-panel settings-form">
          <h2>Request</h2>
          <label>
            <span>Request Type</span>
            <select name="action" value={form.action} onChange={handleChange}>
              <option value="viewing">Book a viewing</option>
              <option value="buy" disabled={property?.status === "For Rent"}>Request to buy</option>
              <option value="rent" disabled={property?.status === "For Sale"}>Apply to rent</option>
            </select>
          </label>
          <label>
            <span>Preferred Date</span>
            <input
              name="viewingDate"
              type="date"
              value={form.viewingDate}
              min={isViewing ? todayForViewings() : undefined}
              required={isViewing}
              onChange={handleChange}
            />
          </label>
          {isViewing && <label>
            <span>Preferred time (SAST)</span>
            <input type="time" name="preferredTime" value={form.preferredTime} onChange={handleChange} required />
          </label>}
          <label>
            <span>Message (optional)</span>
            <textarea name="message" value={form.message} onChange={handleChange} maxLength={2000} />
          </label>
        </div>

        <div className="detail-panel settings-form">
          <h2>Contact details</h2>
          <label>
            <span>Full Name</span>
            <input
              name="fullName"
              value={form.personalDetails.fullName}
              maxLength={120}
              onChange={(event) => updateNested("personalDetails", event)}
              required
            />
          </label>
          <label>
            <span>Email</span>
            <input
              name="email"
              type="email"
              value={form.personalDetails.email}
              maxLength={190}
              onChange={(event) => updateNested("personalDetails", event)}
              required
            />
          </label>
          <label>
            <span>Phone</span>
            <input
              name="phone"
              type="tel"
              maxLength={40}
              value={form.personalDetails.phone}
              onChange={(event) => updateNested("personalDetails", event)}
              required
            />
          </label>
          {!isViewing && <label>
            <span>Preferred move-in date (optional)</span>
            <input
              name="moveInDate"
              type="date"
              value={form.personalDetails.moveInDate}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>}
        </div>

        {!isViewing && <><div className="detail-panel settings-form">
          <h2>Financing preferences</h2>
          <label>
            <span>Payment Method</span>
            <select
              name="method"
              value={form.financing.method}
              onChange={(event) => updateNested("financing", event)}
            >
              <option value="">Select method</option>
              <option value="cash">Cash</option>
              <option value="bond">Home Loan / Bond</option>
              <option value="rental-income">Rental Income</option>
            </select>
          </label>
          <label className="setting-check">
            <input
              name="depositReady"
              type="checkbox"
              checked={form.financing.depositReady}
              onChange={(event) => updateNested("financing", event)}
            />
            <span>Deposit is ready</span>
          </label>
          <label className="setting-check">
            <input
              name="preApproved"
              type="checkbox"
              checked={form.financing.preApproved}
              onChange={(event) => updateNested("financing", event)}
            />
            <span>Pre-approved</span>
          </label>
        </div>

        <div className="detail-panel settings-form">
          <h2>Additional details</h2>
          <label>
            <span>Property notes (optional)</span>
            <textarea
              name="notes"
              value={form.personalDetails.notes}
              maxLength={2000}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
        </div>
        </>}

        <p className="field-hint">We use your details to respond to this request. Read our <Link to="/privacy">privacy notice</Link>.</p>
        <div className="request-actions">
          <Link className="button button-ghost" to={`/properties/${id}`}>
            Back
          </Link>
          <button className="button button-primary" type="submit" disabled={submitting || property?.state !== "published"}>
            {submitting ? "Sending…" : isViewing ? "Request viewing" : "Submit application"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default RequestDetails;
