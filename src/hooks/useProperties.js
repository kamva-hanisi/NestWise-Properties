import { useEffect, useState } from "react";
import { getProperties } from "../services/api.js";

const initial = { properties: [], loading: true, error: "" };

export function useProperties(query = "") {
  const [state, setState] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const filters = Object.fromEntries(new URLSearchParams(query));

    getProperties(filters, controller.signal)
      .then(({ properties }) => setState({ query, properties, error: "" }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ query, properties: [], error: error.message });
      });

    return () => controller.abort();
  }, [query]);

  return state?.query === query ? { ...state, loading: false } : initial;
}
