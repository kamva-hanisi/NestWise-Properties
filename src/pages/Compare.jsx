import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { comparisonLimit, useComparison } from "../hooks/useFavorites.js";
import { useProperties } from "../hooks/useProperties.js";

const rows = [
  ["Price", (property) => `${property.formattedPrice}${property.status === "For Rent" ? " / month" : ""}`],
  ["Market", (property) => property.status],
  ["Location", (property) => property.location],
  ["Property type", (property) => property.type],
  ["Bedrooms", (property) => property.beds],
  ["Bathrooms", (property) => property.baths],
  ["Size", (property) => property.size || "—"],
  ["Area", (property) => property.area || "—"]
];

export default function Compare() {
  const { properties, loading, error } = useProperties();
  const { comparison, toggleComparison } = useComparison();
  const selected = comparison.map((id) => properties.find((property) => property.id === id));
  const unavailable = comparison.filter((_, index) => !selected[index]);
  const available = selected.filter(Boolean);

  return (
    <section className="section container page-section">
      <header className="market-heading">
        <h1>Compare properties</h1>
        <p>See prices and features for up to {comparisonLimit} homes side by side.</p>
      </header>
      {loading && <p className="status" role="status">Loading properties…</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!loading && !error && unavailable.length > 0 && (
        <p className="status">
          Some selected listings are no longer available.{" "}
          <button className="text-button" type="button" onClick={() => unavailable.forEach(toggleComparison)}>Remove unavailable listings</button>
        </p>
      )}
      {!loading && !error && (available.length ? (
        <>
          <div className="comparison-wrap" role="region" aria-label="Property comparison table" tabIndex={0}>
            <table className="comparison-table">
              <thead>
                <tr>
                  <th scope="col">Property</th>
                  {available.map((property) => (
                    <th scope="col" key={property.id}>
                      <img src={property.image} alt="" />
                      <Link to={`/properties/${property.id}`}>{property.title}</Link>
                      <button className="text-button" type="button" aria-label={`Remove ${property.title} from comparison`} onClick={() => toggleComparison(property.id)}>Remove</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {available.map((property) => <td key={property.id}>{value(property)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison.length < comparisonLimit && <Link className="button button-secondary compare-cta" to="/properties">Add another property <Icon name="arrow" /></Link>}
        </>
      ) : (
        <div className="empty-state">
          <Icon name="compare" />
          <h2>Choose properties to compare</h2>
          <p>Select Compare on a listing to add it to this table.</p>
          <Link className="button button-secondary" to="/properties">Browse properties</Link>
        </div>
      ))}
    </section>
  );
}
