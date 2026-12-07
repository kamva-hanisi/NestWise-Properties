import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import CompareButton from "./CompareButton.jsx";

function PropertyCard({ property, isFavorite, onFavorite }) {
  const path = `/properties/${property.id}`;

  return (
    <article className="property-card">
      <div className="property-media">
        <Link to={path} className="property-image-link" tabIndex={-1} aria-hidden="true">
          <img src={property.image} alt="" loading="lazy" />
        </Link>
        <span className="listing-badge">{property.status}</span>
        <button
          className="save-button"
          type="button"
          aria-pressed={isFavorite}
          aria-label={`Save ${property.title}`}
          onClick={() => onFavorite(property.id)}
        >
          <Icon name="heart" />
        </button>
      </div>
      <div className="property-card-body">
        <div className="property-meta">
          <strong>{property.formattedPrice}</strong>
          {property.status === "For Rent" && <small>/ month</small>}
        </div>
        <h3><Link to={path}>{property.title}</Link></h3>
        <p className="location"><Icon name="pin" />{property.location}</p>
        <ul className="card-specs" aria-label="Property features">
          <li><Icon name="bed" />{property.beds} {property.beds === 1 ? "bed" : "beds"}</li>
          <li><Icon name="bath" />{property.baths} {property.baths === 1 ? "bath" : "baths"}</li>
          <li><Icon name="size" />{property.area}</li>
        </ul>
        <div className="card-actions">
          <Link className="card-details" to={path} aria-label={`View details for ${property.title}`}>View details <Icon name="arrow" /></Link>
          <CompareButton property={property} />
        </div>
      </div>
    </article>
  );
}

export default PropertyCard;
