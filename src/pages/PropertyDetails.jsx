import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import BookingForm from "../components/BookingForm.jsx";
import CompareButton from "../components/CompareButton.jsx";
import ContactForm from "../components/ContactForm.jsx";
import Icon from "../components/Icon.jsx";
import ListingGallery from "../components/ListingGallery.jsx";
import PropertyGrid from "../components/PropertyGrid.jsx";
import { useFavorites } from "../hooks/useFavorites.js";
import { useProperties } from "../hooks/useProperties.js";
import { getProperty } from "../services/api.js";

function PropertyDetails() {
  const { id } = useParams();
  return <Listing key={id} id={id} />;
}

function Listing({ id }) {
  const siteName = useOutletContext()?.siteName || "NestWise Properties";
  const [property, setProperty] = useState(null);
  const [error, setError] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const { properties } = useProperties();
  const { favorites, toggleFavorite, isFavorite } = useFavorites();

  useEffect(() => {
    const controller = new AbortController();
    getProperty(id, controller.signal).then(setProperty).catch((apiError) => {
      if (!controller.signal.aborted) setError(apiError.message);
    });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!property?.title) return;
    document.title = `${property.title} | ${siteName}`;
    return () => { document.title = siteName; };
  }, [property?.title, siteName]);

  async function share() {
    const url = new URL(`/properties/${id}`, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("Link copied.");
    } catch {
      setShareStatus(url);
    }
  }

  if (error) {
    return (
      <section className="section container page-section">
        <p className="alert alert-error" role="alert">{error}</p>
        <Link className="button button-secondary" to="/properties">Back to properties</Link>
      </section>
    );
  }

  if (!property) {
    return <p className="status container page-status" role="status">Loading property…</p>;
  }

  const related = properties
    .filter((item) => item.id !== property.id && item.status === property.status)
    .sort((a, b) => Number(b.type === property.type) - Number(a.type === property.type))
    .slice(0, 3);
  const available = property.state === "published";
  const availability = available ? property.status : property.state === "sold" ? "Sold" : "Let";

  return (
    <section className="section container detail-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/properties">Properties</Link>
        <span aria-hidden="true">/</span>
        <Link to={property.status === "For Rent" ? "/rent" : "/buy"}>{property.status}</Link>
      </nav>

      <div className="listing-hero">
        <ListingGallery property={property} />
        <div className="listing-summary">
          <div className="listing-summary-top">
            <span className="listing-badge">{availability}</span>
            <span>{property.type}</span>
          </div>
          <h1>{property.title}</h1>
          <p className="listing-location"><Icon name="pin" /> {property.location}</p>
          <p className="listing-price">
            <strong>{property.formattedPrice}</strong>
            {property.status === "For Rent" && <span> / month</span>}
          </p>
          {available && <a className="button button-secondary listing-viewing" href="#viewing">Request a viewing <Icon name="arrow" /></a>}
          <div className="listing-actions">
            <button className="compare-button save-toggle" type="button" aria-pressed={isFavorite(property.id)} onClick={() => toggleFavorite(property.id)}>
              <Icon name="heart" /> {isFavorite(property.id) ? "Saved" : "Save"}
            </button>
            <CompareButton property={property} />
            <button className="compare-button" type="button" onClick={share}><Icon name="share" /> Share</button>
          </div>
          {shareStatus === "Link copied." && <p className="share-status" role="status">{shareStatus}</p>}
          {shareStatus.startsWith("http") && <label><span>Property link</span><input readOnly value={shareStatus} onFocus={(event) => event.target.select()} /></label>}
        </div>
      </div>

      <div className="listing-panels">
        <div className="detail-panel">
          <h2>Property details</h2>
          {property.description && <p className="listing-description">{property.description}</p>}
          <dl className="listing-facts">
            {[
              ["Type", property.type], ["Bedrooms", property.beds], ["Bathrooms", property.baths],
              ["Size", property.size || "—"], ["Area", property.area || "—"]
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          {property.amenities?.length > 0 && (
            <>
              <h3>Amenities</h3>
              <ul className="listing-amenities">{property.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
            </>
          )}
        </div>

        {available && (
          <div className="detail-panel" id="viewing">
            <h2>Request a viewing</h2>
            <BookingForm property={property} />
          </div>
        )}

        <div className="detail-panel listing-inquiry">
          <h2>Contact an agent</h2>
          <ContactForm properties={available ? [property] : []} selectedProperty={available ? property : undefined} />
        </div>
      </div>

      {related.length > 0 && (
        <div className="related-properties">
          <div className="feature-heading">
            <h2>Similar properties</h2>
            <Link className="button button-ghost" to={property.status === "For Rent" ? "/rent" : "/buy"}>See more listings <Icon name="arrow" /></Link>
          </div>
          <PropertyGrid properties={related} favorites={favorites} onFavorite={toggleFavorite} />
        </div>
      )}
    </section>
  );
}

export default PropertyDetails;
