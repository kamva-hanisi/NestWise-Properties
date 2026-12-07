import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import ContactForm from "../components/ContactForm.jsx";
import { getProperties } from "../services/api.js";
import { defaultSiteSettings } from "../../shared/siteSettings.js";

function Contact() {
  const [properties, setProperties] = useState([]);
  const { contactEmail, contactPhone, officeAddress } = useOutletContext() || defaultSiteSettings;
  const phoneNumber = contactPhone.replace(/[^\d+]/g, "");

  useEffect(() => {
    getProperties().then((data) => setProperties(data.properties)).catch(() => setProperties([]));
  }, []);

  return (
    <section className="section contact-section page-contact">
      <div className="container contact-layout">
        <div>
          <p className="eyebrow">Contact</p>
          <h1>Let us find your perfect property.</h1>
          <p>
            Ask about a listing, tell us what you’re looking for, or speak to an
            agent about selling or letting your property.
          </p>
          {(contactEmail || contactPhone || officeAddress) && (
            <address className="office-contact">
              {contactEmail && <a href={`mailto:${encodeURIComponent(contactEmail).replace("%40", "@")}`}>{contactEmail}</a>}
              {contactPhone && (phoneNumber ? <a href={`tel:${phoneNumber}`}>{contactPhone}</a> : <span>{contactPhone}</span>)}
              {officeAddress && <span>{officeAddress}</span>}
            </address>
          )}
        </div>
        <ContactForm properties={properties} />
      </div>
    </section>
  );
}

export default Contact;
