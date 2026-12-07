import { useSyncExternalStore } from "react";

const empty = [];
export const comparisonLimit = 3;

function createPropertyList(key, limit = Infinity) {
  const subscribers = new Set();

  function read(value) {
    try {
      const ids = JSON.parse(value);
      return Array.isArray(ids)
        ? [...new Set(ids.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, limit)
        : empty;
    } catch {
      return empty;
    }
  }

  let ids = empty;
  try {
    ids = read(window.localStorage.getItem(key));
  } catch {
    // Keep selections available for this session when browser storage is blocked.
  }

  function notify() {
    subscribers.forEach((subscriber) => subscriber());
  }

  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      ids = read(event.newValue);
      notify();
    }
  });

  return {
    subscribe(subscriber) {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    },
    snapshot: () => ids,
    toggle(id) {
      if (ids.includes(id)) {
        ids = ids.filter((item) => item !== id);
      } else {
        if (ids.length >= limit) return;
        ids = [...ids, id];
      }

      try {
        window.localStorage.setItem(key, JSON.stringify(ids));
      } catch {
        // The current session still has the updated selection.
      }
      notify();
    }
  };
}

const saved = createPropertyList("nestwise:favorites");
const compared = createPropertyList("nestwise:comparison", comparisonLimit);

export function useFavorites() {
  const favorites = useSyncExternalStore(saved.subscribe, saved.snapshot);
  return { favorites, toggleFavorite: saved.toggle, isFavorite: (id) => favorites.includes(id) };
}

export function useComparison() {
  const comparison = useSyncExternalStore(compared.subscribe, compared.snapshot);
  return { comparison, toggleComparison: compared.toggle };
}
