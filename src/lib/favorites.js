const KEY = "jb:favorites:v1";

/** Favorited dish ids on this device (until accounts exist). */
export function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? [...new Set(raw.filter((id) => Number.isInteger(id) && id > 0))] : [];
  } catch {
    return [];
  }
}

export function saveFavorites(ids) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))]));
  } catch {
    /* private mode / storage full: favorites still work for this visit */
  }
}

/**
 * Favourites sync rule when a customer signs in:
 *   server list wins when it has entries; a first sign-in with an empty server list migrates device picks up.
 * Returns { ids, upload } — `upload` is true when the local picks should be pushed to the account.
 */
export function favoritesOnSignIn(localIds = [], serverIds = []) {
  const clean = (list) => [...new Set((Array.isArray(list) ? list : []).filter((id) => Number.isInteger(id) && id > 0))];
  const local = clean(localIds);
  const server = clean(serverIds);
  if (server.length > 0) return { ids: server, upload: false };
  if (local.length > 0) return { ids: local, upload: true };
  return { ids: [], upload: false };
}
