import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PropertyGrid from "../components/PropertyGrid.jsx";
import { propertyTypes } from "../components/SearchForm.jsx";
import { useFavorites } from "../hooks/useFavorites.js";
import { getProperties } from "../services/api.js";

const paths = [
  { to: "/buy", icon: "brand", title: "Buy a home", text: "Find houses, townhouses, and apartments for sale." },
  { to: "/rent", icon: "key", title: "Find a rental", text: "Explore rental homes that fit your budget." },
  { to: "/post/sell", icon: "pin", title: "Sell your property", text: "Tell us about your property and an agent can help with the next steps." }
];

function Home() {
  const [market, setMarket] = useState("buy");
  const [listings, setListings] = useState(null);
  const [error, setError] = useState("");
  const { favorites, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    getProperties({ sort: "featured" }, controller.signal)
      .then(({ properties }) => setListings(properties.filter((property) => property.featured).slice(0, 3)))
      .catch((apiError) => {
        if (!controller.signal.aborted) setError(apiError.message);
      });
    return () => controller.abort();
  }, []);

  function search(event) {
    event.preventDefault();
    const searchParams = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (value.trim()) searchParams.set(key, value.trim());
    }
    navigate({ pathname: `/${market}`, search: searchParams.toString() });
  }

  return (
    <>
      <section className="home-hero">
        <div className="container home-hero-content">
          <h1>Find your<br />place to call <em>home.</em></h1>
          <p>Explore homes for sale and rent, compare your favourites, and take the next step with NestWise.</p>
          <Link className="home-hero-link" to="/properties">Explore all properties <Icon name="arrow" /></Link>
        </div>
      </section>

      <div className="container home-search">
        <div className="market-tabs" role="group" aria-label="Search market">
          <button type="button" aria-pressed={market === "buy"} onClick={() => setMarket("buy")}>Buy</button>
          <button type="button" aria-pressed={market === "rent"} onClick={() => setMarket("rent")}>Rent</button>
        </div>
        <form className="quick-search" onSubmit={search}>
          <label>
            <span>Location</span>
            <span className="search-input"><Icon name="pin" /><input name="location" placeholder="City, suburb or province" /></span>
          </label>
          <label>
            <span>Property type</span>
            <span className="search-input"><Icon name="brand" /><select name="type">
              <option value="">Any property type</option>
              {propertyTypes.map((type) => <option key={type}>{type}</option>)}
            </select></span>
          </label>
          <label>
            <span>{market === "rent" ? "Monthly budget" : "Maximum budget"}</span>
            <span className="search-input"><span className="currency-icon" aria-hidden="true">R</span><input key={market} name="maxPrice" type="number" min="1" step="1" placeholder="Any price" /></span>
          </label>
          <button className="button button-secondary" type="submit"><Icon name="search" /> Search properties</button>
        </form>
      </div>

      <section className="section container home-featured" aria-labelledby="featured-title">
        <div className="feature-heading">
          <div>
            <h2 id="featured-title">Featured properties</h2>
            <p>Browse a selection of homes for sale and rent.</p>
          </div>
          <Link className="button button-ghost" to="/properties">View all properties <Icon name="arrow" /></Link>
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {!listings && !error && <p className="status" role="status">Loading featured properties…</p>}
        {listings && <PropertyGrid properties={listings} favorites={favorites} onFavorite={toggleFavorite} />}
      </section>

      <section className="home-pathways">
        <div className="container">
          <h2>What’s your next move?</h2>
          <div className="pathway-grid">
            {paths.map(({ to, icon, title, text }) => (
              <Link className="pathway-card" to={to} key={to}>
                <span className="pathway-icon"><Icon name={icon} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
                <Icon name="arrow" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container home-contact">
        <div>
          <h2>Need help with your property search?</h2>
          <p>Speak with a NestWise agent about buying, renting, or putting your property on the market.</p>
        </div>
        <Link className="button button-light" to="/contact">Talk to an agent <Icon name="arrow" /></Link>
      </section>
    </>
  );
}

export default Home;
