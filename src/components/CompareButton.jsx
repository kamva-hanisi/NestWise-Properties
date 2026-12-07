import { comparisonLimit, useComparison } from "../hooks/useFavorites.js";
import Icon from "./Icon.jsx";

export default function CompareButton({ property }) {
  const { comparison, toggleComparison } = useComparison();
  const selected = comparison.includes(property.id);
  const full = !selected && comparison.length >= comparisonLimit;

  return (
    <button
      className="compare-button"
      type="button"
      aria-label={full ? `Compare ${property.title} (limit reached)` : `Compare ${property.title}`}
      aria-pressed={selected}
      disabled={full}
      title={full ? `You can compare up to ${comparisonLimit} properties` : undefined}
      onClick={() => toggleComparison(property.id)}
    >
      <Icon name="compare" /> {selected ? "Selected" : "Compare"}
    </button>
  );
}
