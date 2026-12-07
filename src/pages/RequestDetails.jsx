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
      idNumber: "",
      occupation: "",
      employer: "",
      monthlyIncome: "",
      currentAddress: "",
      moveInDate: "",
      householdSize: "",
      notes: ""
    },
    financing: {
      method: "",
      depositReady: false,
      preApproved: false
    },
    emergencyContact: {
      name: "",
      phone: "",
      relationship: ""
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
      const { action, viewingDate, preferredTime, message, personalDetails, financing, emergencyContact } = form;
      const { fullName, email, phone } = personalDetails;
      await createBooking({
        action, viewingDate, preferredTime, message, propertyId: Number(id),
        ...(isViewing ? { personalDetails: { fullName, email, phone } } : { personalDetails, financing, emergencyContact })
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
        title={isViewing ? "Request a property viewing" : "Complete your application"}
        text={isViewing ? "Tell us how to reach you and when you’d like to visit." : "Share the details an agent needs to review your application."}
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
              <option value="buy">Request to buy</option>
              <option value="rent">Apply to rent</option>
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
          {!isViewing && <>
          <label>
            <span>ID Number</span>
            <input
              name="idNumber"
              value={form.personalDetails.idNumber}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
          <label>
            <span>Current Address</span>
            <input
              name="currentAddress"
              value={form.personalDetails.currentAddress}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
          <label>
            <span>Move-in Date</span>
            <input
              name="moveInDate"
              type="date"
              value={form.personalDetails.moveInDate}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
          </>}
        </div>

        {!isViewing && <><div className="detail-panel settings-form">
          <h2>Work & Finance</h2>
          <label>
            <span>Occupation</span>
            <input
              name="occupation"
              value={form.personalDetails.occupation}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
          <label>
            <span>Employer</span>
            <input
              name="employer"
              value={form.personalDetails.employer}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
          <label>
            <span>Monthly Income</span>
            <input
              name="monthlyIncome"
              value={form.personalDetails.monthlyIncome}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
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
          <h2>Emergency Contact</h2>
          <label>
            <span>Name</span>
            <input
              name="name"
              value={form.emergencyContact.name}
              onChange={(event) => updateNested("emergencyContact", event)}
            />
          </label>
          <label>
            <span>Phone</span>
            <input
              name="phone"
              value={form.emergencyContact.phone}
              onChange={(event) => updateNested("emergencyContact", event)}
            />
          </label>
          <label>
            <span>Relationship</span>
            <input
              name="relationship"
              value={form.emergencyContact.relationship}
              onChange={(event) => updateNested("emergencyContact", event)}
            />
          </label>
          <label>
            <span>Extra Notes</span>
            <textarea
              name="notes"
              value={form.personalDetails.notes}
              onChange={(event) => updateNested("personalDetails", event)}
            />
          </label>
        </div>
        </>}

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
