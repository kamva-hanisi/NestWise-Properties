import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PropertyGrid from "../components/PropertyGrid.jsx";
import { useFavorites } from "../hooks/useFavorites.js";
import { useProperties } from "../hooks/useProperties.js";

function Favorites() {
  const { properties, loading, error } = useProperties();
  const { favorites, toggleFavorite } = useFavorites();
  const saved = properties.filter((property) => favorites.includes(property.id));

  return (
    <section className="section container page-section">
      <header className="market-heading">
        <h1>Saved properties</h1>
        <p>Keep track of the homes you like. Your list is saved in this browser.</p>
      </header>
      {loading && <p className="status" role="status">Loading saved properties…</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!loading && !error && (saved.length ? (
        <PropertyGrid properties={saved} favorites={favorites} onFavorite={toggleFavorite} />
      ) : (
        <div className="empty-state">
          <Icon name="heart" />
          <h2>No saved properties yet</h2>
          <p>Select the heart on a property to save it here.</p>
          <Link className="button button-secondary" to="/properties">Browse properties</Link>
        </div>
      ))}
    </section>
  );
}

export default Favorites;
