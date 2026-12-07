import { useState } from "react";
import Icon from "./Icon.jsx";

export const propertyTypes = ["House", "Townhouse", "Apartment"];
export const propertyStatuses = ["For Sale", "For Rent"];
export const sortOptions = {
  featured: "Featured first",
  "price-asc": "Price (low to high)",
  "price-desc": "Price (high to low)",
  "beds-desc": "Most bedrooms"
};

const numericFilters = ["minPrice", "maxPrice", "minBeds", "minBaths"];

export function readSearch(params) {
  const filters = {
    location: params.get("location")?.trim() || "",
    type: propertyTypes.includes(params.get("type")) ? params.get("type") : "",
    status: propertyStatuses.includes(params.get("status")) ? params.get("status") : ""
  };

  for (const key of numericFilters) {
    const value = Number(params.get(key));
    filters[key] = Number.isSafeInteger(value) && value > 0 ? String(value) : "";
  }

  return filters;
}

export default function SearchForm({ filters, lockedStatus, lockedType, onApply, onReset }) {
  const [draft, setDraft] = useState(filters);
  const [advanced, setAdvanced] = useState(Boolean(filters.minPrice || filters.minBeds || filters.minBaths));

  function change(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
  }

  function submit(event) {
    event.preventDefault();
    onApply(draft);
  }

  function reset() {
    setDraft(readSearch(new URLSearchParams()));
    setAdvanced(false);
    onReset();
  }

  return (
    <form className="market-search" onSubmit={submit}>
      <div className="market-search-fields">
        <label>
          <span>Location</span>
          <input name="location" value={draft.location} onChange={change} placeholder="City, suburb or province" />
        </label>
        <label>
          <span>Property type</span>
          <select name="type" value={lockedType || draft.type} onChange={change} disabled={Boolean(lockedType)}>
            <option value="">Any property type</option>
            {propertyTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label>
          <span>{(lockedStatus || draft.status) === "For Rent" ? "Maximum monthly rent (R)" : "Maximum budget (R)"}</span>
          <input name="maxPrice" value={draft.maxPrice} onChange={change} type="number" min={draft.minPrice || "1"} step="1" placeholder="Any price" />
        </label>
        {!lockedStatus && (
          <label>
            <span>Market</span>
            <select name="status" value={draft.status} onChange={change}>
              <option value="">Buy or rent</option>
              {propertyStatuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
        )}
      </div>
      <div id="advanced-filters" className="market-search-fields" hidden={!advanced}>
        <label>
          <span>Minimum budget (R)</span>
          <input name="minPrice" value={draft.minPrice} onChange={change} type="number" min="1" max={draft.maxPrice || undefined} step="1" placeholder="No minimum" />
        </label>
        <label>
          <span>Bedrooms</span>
          <select name="minBeds" value={draft.minBeds} onChange={change}>
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}+</option>)}
          </select>
        </label>
        <label>
          <span>Bathrooms</span>
          <select name="minBaths" value={draft.minBaths} onChange={change}>
            <option value="">Any</option>
            {[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count}+</option>)}
          </select>
        </label>
      </div>
      <div className="market-search-actions">
        <button className="button button-secondary" type="submit"><Icon name="search" /> Search properties</button>
        <button className="button button-ghost" type="button" aria-expanded={advanced} aria-controls="advanced-filters" onClick={() => setAdvanced(!advanced)}>
          {advanced ? "Fewer filters" : "More filters"} <Icon name="chevron" />
        </button>
        <button className="text-button" type="button" onClick={reset}>Clear filters</button>
      </div>
    </form>
  );
}
