import { useCallback, useEffect, useRef, useState } from "react";
import { loadFavorites, saveFavorites, favoritesOnSignIn } from "../lib/favorites.js";
import { useAuthOptional } from "../context/AuthContext.js";

/**
 * Favorites: device-local for guests; when signed in they sync to the account (server list wins, a first
 * sign-in migrates device picks up). Toggles save locally and push to the account in the background.
 */
export function useFavorites() {
  const auth = useAuthOptional();
  const [ids, setIds] = useState(loadFavorites);
  const syncedUser = useRef(null);
  const userId = auth?.user?.id ?? null;
  const serverIds = auth?.profile?.favoriteIds;
  const serverKey = Array.isArray(serverIds) ? serverIds.join(",") : "";

  useEffect(() => {
    if (!userId || !Array.isArray(serverIds) || syncedUser.current === userId) return undefined;
    syncedUser.current = userId;
    const result = favoritesOnSignIn(loadFavorites(), serverIds);
    saveFavorites(result.ids);
    const timer = setTimeout(() => setIds(result.ids), 0);
    if (result.upload) auth.updateProfile({ favoriteIds: result.ids }).catch(() => {});
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync once per signed-in user
  }, [userId, serverKey]);

  const toggle = useCallback(
    (id) => {
      const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
      setIds(next);
      saveFavorites(next);
      if (auth?.user?.id && auth.profile) auth.updateProfile({ favoriteIds: next }).catch(() => {});
    },
    [ids, auth],
  );

  return { ids, toggle };
}
