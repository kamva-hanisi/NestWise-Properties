import { Link, useSearchParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PropertyGrid from "../components/PropertyGrid.jsx";
import SearchForm, { readSearch, sortOptions } from "../components/SearchForm.jsx";
import { comparisonLimit, useComparison, useFavorites } from "../hooks/useFavorites.js";
import { useProperties } from "../hooks/useProperties.js";

function PropertyMarketPage({ status = "", type = "", title, text }) {
  const [params, setParams] = useSearchParams();
  const filters = readSearch(params);
  const sort = Object.hasOwn(sortOptions, params.get("sort")) ? params.get("sort") : "featured";
  const query = new URLSearchParams(Object.entries({
    ...filters,
    type: type || filters.type,
    status: status || filters.status,
    sort
  }).filter(([, value]) => value)).toString();
  const { properties, loading, error } = useProperties(query);
  const { favorites, toggleFavorite } = useFavorites();
  const { comparison } = useComparison();

  function applySearch(nextFilters) {
    const values = { ...nextFilters, sort: sort === "featured" ? "" : sort };
    if (status) delete values.status;
    if (type) delete values.type;
    setParams(Object.entries(values).filter(([, value]) => value.trim()));
  }

  function changeSort(event) {
    const next = new URLSearchParams(params);
    if (event.target.value === "featured") next.delete("sort");
    else next.set("sort", event.target.value);
    setParams(next);
  }

  return (
    <section className="section container page-section market-page">
      <header className="market-heading">
        <h1>{title}</h1>
        <p>{text}</p>
      </header>
      <nav className="market-navigation" aria-label="Property market">
        <Link to="/properties" aria-current={!status ? "page" : undefined}>All listings</Link>
        <Link to="/buy" aria-current={status === "For Sale" && !type ? "page" : undefined}>For sale</Link>
        <Link to="/rent" aria-current={status === "For Rent" && !type ? "page" : undefined}>For rent</Link>
      </nav>
      <SearchForm
        key={`${status}|${type}|${JSON.stringify(filters)}`}
        filters={filters}
        lockedStatus={status}
        lockedType={type}
        onApply={applySearch}
        onReset={() => setParams({})}
      />

      <div className="market-results">
        <div className="results-toolbar">
          <p role="status">{loading ? "Searching properties…" : error ? "" : `${properties.length} ${properties.length === 1 ? "property" : "properties"} found`}</p>
          <div>
            <Link className="text-link" to="/compare">
              <Icon name="compare" /> Compare {comparison.length > 0 && `(${comparison.length}/${comparisonLimit})`}
            </Link>
            <label className="sort-control">
              <span>Sort by</span>
              <select value={sort} onChange={changeSort}>
                {Object.entries(sortOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {!loading && !error && (properties.length ? (
          <PropertyGrid properties={properties} favorites={favorites} onFavorite={toggleFavorite} />
        ) : (
          <div className="empty-state">
            <Icon name="search" />
            <h2>No properties match your filters</h2>
            <p>Try a different location, price range, or property type.</p>
            <button className="button button-secondary" type="button" onClick={() => setParams({})}>Clear filters</button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default PropertyMarketPage;
