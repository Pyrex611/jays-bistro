import { useCallback, useEffect, useState } from "react";
import { loadFavorites, saveFavorites } from "../lib/favorites.js";

/** Favorites list persisted on this device. */
export function useFavorites() {
  const [ids, setIds] = useState(loadFavorites);

  useEffect(() => saveFavorites(ids), [ids]);

  const toggle = useCallback((id) => {
    setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  return { ids, toggle };
}
