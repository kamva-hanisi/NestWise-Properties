import { Link, useOutletContext } from "react-router-dom";
import SectionHeader from "../components/SectionHeader.jsx";
import { defaultSiteSettings } from "../../shared/siteSettings.js";

export default function Privacy() {
  const { siteName, contactEmail, officeAddress, privacyEmail, retentionNotice } = useOutletContext() || defaultSiteSettings;
  const privacyContact = privacyEmail || contactEmail;

  return (
    <section className="section container page-section">
      <SectionHeader eyebrow={siteName} title="Privacy notice" />
      <div className="detail-panel">
        <h2>Information you share</h2>
        <p>We use your name, email and any phone number you provide to manage your account and reply to you. We use the property details, preferences and messages you submit to respond to enquiries, arrange viewings and process property requests. Required fields are marked on each form.</p>
        <p>Initial property requests use contact and property details. Only include information relevant to your request in free-text fields. Staff may ask for more information if your purchase or rental progresses.</p>
        <h2>Who can access it</h2>
        <p>Authorised staff can access information for enquiries, submissions and applications they manage. Property details may be made public when a listing is published. Hosting, database and email services process information needed to run the site and deliver messages.</p>
        <h2>Saved preferences and account records</h2>
        <p>Your browser stores your saved properties, comparisons and sign-in session. You can update your details, change your email preferences or delete your customer account and its requests in <Link to="/settings">Account settings</Link>. Other business records, such as enquiries and published listings, are handled separately.</p>
        {retentionNotice && <>
          <h2>Retention periods</h2>
          <p style={{ whiteSpace: "pre-line" }}>{retentionNotice}</p>
        </>}
        <h2>Privacy questions</h2>
        <p>Contact {siteName} to ask what information we hold, how long we keep specific records, or to request access, correction or removal. You can reach us through the <Link to="/contact">contact page</Link>{privacyContact ? <> or at <a href={`mailto:${encodeURIComponent(privacyContact).replace("%40", "@")}`}>{privacyContact}</a></> : ""}.</p>
        {officeAddress && <p>{officeAddress}</p>}
      </div>
    </section>
  );
}
