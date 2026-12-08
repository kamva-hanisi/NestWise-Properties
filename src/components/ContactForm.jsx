import { useState } from "react";
import { Link } from "react-router-dom";
import { createInquiry } from "../services/api.js";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  propertyId: "",
  message: ""
};

function ContactForm({ properties = [], selectedProperty }) {
  const [form, setForm] = useState({
    ...emptyForm,
    propertyId: selectedProperty ? String(selectedProperty.id) : "",
    message: selectedProperty ? `I am interested in ${selectedProperty.title}.` : ""
  });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice("");
    setError("");
    setSending(true);

    try {
      const data = await createInquiry(form);
      setNotice(data.message);
      setForm(emptyForm);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      <label>
        <span>Name</span>
        <input name="name" autoComplete="name" maxLength={120} value={form.name} onChange={handleChange} required />
      </label>
      <label>
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" maxLength={190} value={form.email} onChange={handleChange} required />
      </label>
      <label>
        <span>Phone</span>
        <input name="phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={handleChange} />
      </label>
      <label>
        <span>Property</span>
        <select name="propertyId" value={form.propertyId} onChange={handleChange}>
          <option value="">General inquiry</option>
          {properties.map((property) => (
            <option key={property.id} value={property.id}>
              {property.title}
            </option>
          ))}
        </select>
      </label>
      <label className="full">
        <span>Message</span>
        <textarea
          name="message"
          value={form.message}
          onChange={handleChange}
          placeholder="Tell us what you are looking for"
          maxLength={4000}
          required
        />
      </label>
      <p className="field-hint">We use your details to reply to this enquiry. Read our <Link to="/privacy">privacy notice</Link>.</p>
      <button className="button button-primary" type="submit" disabled={sending}>
        {sending ? "Sending…" : "Send enquiry"}
      </button>
      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </form>
  );
}

export default ContactForm;
